"""Practice interview question generation and constructive answer evaluation."""

from __future__ import annotations

import json

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.models import InterviewAnswer, InterviewSession, User
from app.schemas.interview import (
    AnswerEvaluation,
    EvaluationOut,
    GeneratedQuestionItem,
    GeneratedQuestions,
    InterviewHistoryOut,
    InterviewQuestionOut,
    InterviewSessionOut,
)
from app.services import gemini_service

ALL_CATEGORIES = [
    "Technical",
    "Resume-based",
    "Project-based",
    "Job description-based",
    "Scenario-based",
    "HR and behavioral",
]

INTERVIEW_SYSTEM = gemini_service.SAFETY_INSTRUCTIONS + """
Questions are practice prompts, never predictions of real interview questions. Base them on the
supplied resume and job description. Sample answers must be outlines of what to discuss, not
invented candidate achievements. Evaluation must be constructive and educational only.
"""


def _skills(resume, job) -> list[str]:
    values = list(job.extracted_skills or []) + list(resume.detected_skills or [])
    seen: list[str] = []
    for value in values:
        if isinstance(value, dict):
            value = value.get("name", "")
        if value and str(value).strip() and str(value) not in seen:
            seen.append(str(value))
    return seen[:10]


def _fallback_questions(
    resume,
    job,
    count: int,
    categories: list[str],
    role: str,
    difficulty: str,
    experience_level: str,
) -> list[GeneratedQuestionItem]:
    skills = _skills(resume, job) or ["the technologies listed in your resume"]
    primary, secondary = skills[0], skills[1] if len(skills) > 1 else skills[0]
    title = role or job.title or "this role"
    templates = {
        "Technical": f"Explain the core concepts of {primary} and describe a problem where it is a good fit.",
        "Resume-based": f"Walk me through a resume entry that involved {primary}. What was your specific contribution?",
        "Project-based": f"Describe a project you can discuss that used {secondary}. How did you approach it?",
        "Job description-based": f"This role mentions {primary}. How would you apply it to the work described?",
        "Scenario-based": f"Imagine a task that requires both {primary} and {secondary}. How would you plan it?",
        "HR and behavioral": "Tell me about a time you learned something difficult. How did you approach it?",
    }
    items: list[GeneratedQuestionItem] = []
    for index in range(count):
        category = categories[index % len(categories)]
        skill = skills[index % len(skills)]
        items.append(
            GeneratedQuestionItem(
                question=templates.get(category, templates["Technical"]),
                category=category,  # type: ignore[arg-type]
                difficulty=difficulty,  # type: ignore[arg-type]
                relevance=f"Based on your resume, the {title} role and a {experience_level} experience level.",
                concepts=[skill, primary],
                sample_answer=(
                    f"Structure your answer: state the context, explain what you personally did with "
                    f"{skill}, name the tools you genuinely used, and describe an outcome you can verify."
                ),
                related_skills=[skill],
                follow_up=f"What would you do differently if you repeated that work?",
            )
        )
    return items


def generate_session(
    db: Session,
    user: User,
    resume,
    job,
    payload,
    scope: str,
) -> InterviewSession:
    count = min(payload.question_count, settings.MAX_INTERVIEW_QUESTIONS, 10)
    categories = list(payload.categories) or ALL_CATEGORIES[:count]
    items: list[GeneratedQuestionItem] = []
    notice = ""
    if gemini_service.is_available():
        prompt = "\n".join(
            [
                f"Generate exactly {count} practice questions for a {payload.experience_level} candidate "
                f"targeting {payload.role or job.title} at {payload.difficulty} difficulty.",
                f"Use these categories where possible: {', '.join(categories)}.",
                "Every question needs relevance, expected concepts, a sample answer outline, related "
                "skills, and one follow-up question.",
                gemini_service.document_block("resume text", resume.extracted_text),
                gemini_service.document_block("job description", job.description),
                gemini_service.document_block(
                    "settings",
                    json.dumps(
                        {
                            "role": payload.role or job.title,
                            "experience_level": payload.experience_level,
                            "difficulty": payload.difficulty,
                            "question_count": count,
                            "categories": categories,
                        }
                    ),
                ),
            ]
        )
        try:
            generated = gemini_service.generate_structured(
                prompt, GeneratedQuestions, scope=scope, system_instruction=INTERVIEW_SYSTEM
            )
            items = generated.questions[:count]
            notice = generated.notice
        except gemini_service.GeminiError:
            items = []
    if len(items) < count:
        fallback = _fallback_questions(
            resume, job, count, categories, payload.role, payload.difficulty, payload.experience_level
        )
        items = items + fallback[: count - len(items)]

    questions = [
        InterviewQuestionOut(
            id=f"q{index + 1}",
            question=item.question,
            category=item.category,
            difficulty=item.difficulty,
            relevance=item.relevance,
            concepts=item.concepts,
            sample_answer=item.sample_answer,
            related_skills=item.related_skills,
            follow_up=item.follow_up,
        ).model_dump(mode="json")
        for index, item in enumerate(items)
    ]
    session = InterviewSession(
        user_id=user.id,
        resume_id=resume.id,
        job_id=job.id,
        role=(payload.role or job.title).strip(),
        experience_level=payload.experience_level,
        difficulty=payload.difficulty,
        questions=questions,
        notice=notice or (
            "These are practice questions generated from your resume and job description, not "
            "predictions of actual interview questions."
        ),
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


def serialize_session(session: InterviewSession) -> InterviewSessionOut:
    return InterviewSessionOut(
        id=session.id,
        user_id=session.user_id,
        resume_id=session.resume_id,
        job_id=session.job_id,
        role=session.role,
        experience_level=session.experience_level,
        difficulty=session.difficulty,
        questions=[InterviewQuestionOut.model_validate(item) for item in session.questions or []],
        notice=session.notice or "",
        created_at=session.created_at,
    )


def history(db: Session, user: User) -> InterviewHistoryOut:
    sessions = db.scalars(
        select(InterviewSession)
        .where(InterviewSession.user_id == user.id)
        .order_by(InterviewSession.created_at.desc())
        .limit(50)
    ).all()
    return InterviewHistoryOut(
        items=[serialize_session(session) for session in sessions], total=len(sessions)
    )


def _fallback_evaluation(question: InterviewQuestionOut, answer: str) -> AnswerEvaluation:
    text = answer.strip()
    words = len(text.split())
    mentioned = [concept for concept in question.concepts if concept.casefold() in text.casefold()]
    missing = [concept for concept in question.concepts if concept not in mentioned]
    return AnswerEvaluation(
        technical_correctness="AI evaluation is unavailable; check technical claims against official documentation.",
        conceptual_understanding=(
            "Your answer mentions some expected concepts. Consider explaining how they connect."
            if mentioned
            else "The answer did not address the concepts listed with this question."
        ),
        completeness=(
            "The answer covers several points." if words >= 60 else "The answer is brief; add context, your own actions, and a verifiable outcome."
        ),
        clarity="Use a short structure: context, your actions, tools used, and outcome.",
        missing_concepts=missing[:6],
        improvement_suggestions=[
            "Add a specific example from your own experience.",
            "Explain the reasoning behind your choices.",
        ],
        suggested_answer=question.sample_answer,
        follow_up_question=question.follow_up,
        answer_quality_score=None,
    )


def evaluate_answer(
    db: Session,
    user: User,
    session: InterviewSession,
    question: InterviewQuestionOut,
    answer: str,
    scope: str,
) -> EvaluationOut:
    source = "gemini"
    evaluation: AnswerEvaluation
    if gemini_service.is_available():
        prompt = "\n".join(
            [
                "Evaluate this practice answer constructively. Assess technical correctness, conceptual "
                "understanding, completeness and clarity. List missing concepts and improvements, "
                "suggest a stronger answer outline, and ask one follow-up question.",
                "The score is optional educational feedback from 0 to 100. Do not treat it as a "
                "hiring prediction. Never invent experience for the candidate.",
                gemini_service.document_block(
                    "question context",
                    json.dumps(question.model_dump(mode="json")),
                ),
                gemini_service.document_block("candidate answer", answer),
            ]
        )
        try:
            evaluation = gemini_service.generate_structured(
                prompt, AnswerEvaluation, scope=scope, system_instruction=INTERVIEW_SYSTEM
            )
        except gemini_service.GeminiError:
            evaluation = _fallback_evaluation(question, answer)
            source = "fallback"
    else:
        evaluation = _fallback_evaluation(question, answer)
        source = "fallback"

    record = InterviewAnswer(
        user_id=user.id,
        session_id=session.id,
        question_id=question.id,
        question_text=question.question,
        answer_text=answer,
        evaluation=evaluation.model_dump(mode="json"),
        source=source,
        score=evaluation.answer_quality_score,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return EvaluationOut(
        id=record.id,
        session_id=session.id,
        question_id=question.id,
        question=question.question,
        answer_preview=answer[:160],
        evaluation=evaluation,
        source=source,  # type: ignore[arg-type]
        created_at=record.created_at,
    )

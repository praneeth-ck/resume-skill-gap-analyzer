from __future__ import annotations

import logging
from collections import Counter
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.analysis import Analysis, AnalysisSkill
from app.models.interview import InterviewSession
from app.models.job import Job, JobRequirement
from app.models.learning import LearningRoadmap, RoadmapTopic, TopicProgress
from app.models.resume import Resume
from app.models.user import User
from app.schemas.ai import SemanticAnalysisAI
from app.config import settings
from app.schemas.analysis import (
    AnalysisComparison,
    AnalysisDetailOut,
    AnalysisListResponse,
    AnalysisRequest,
    AnalysisSkillOut,
    AnalysisSummaryOut,
    CategoryCount,
    DashboardOut,
    LearningActivityItem,
    MetricsOut,
    TrendPoint,
)
from app.services import resume_service, semantic_analysis_service
from app.services.gemini_service import gemini_service
from app.utils.exceptions import AppError, NotFoundError

logger = logging.getLogger(__name__)

DISCLAIMER = (
    "These are transparent resume-to-job-description document comparison signals. "
    "They are not candidate-quality, employability, hiring-probability, or interview-probability scores."
)


def get_analysis_model(db: Session, user: User, analysis_id: UUID) -> Analysis:
    analysis = db.scalar(
        select(Analysis)
        .options(
            selectinload(Analysis.skills),
            selectinload(Analysis.resume),
            selectinload(Analysis.job),
        )
        .where(Analysis.id == analysis_id, Analysis.user_id == user.id)
    )
    if analysis is None:
        raise NotFoundError("Analysis not found.")
    return analysis


def get_job_model(db: Session, user: User, job_id: UUID) -> Job:
    job = db.scalar(
        select(Job)
        .options(selectinload(Job.requirements))
        .where(Job.id == job_id, Job.user_id == user.id)
    )
    if job is None:
        raise NotFoundError("Job not found.")
    return job


def _pct(numerator: int, denominator: int) -> float | None:
    if denominator <= 0:
        return None
    return round((numerator / denominator) * 100, 1)


def compute_metrics(result: SemanticAnalysisAI) -> MetricsOut:
    eligible = [s for s in result.skills if s.requirement_classification in ("mandatory", "preferred")]
    direct = [s for s in eligible if s.classification == "direct_match"]
    mandatory = [s for s in eligible if s.requirement_classification == "mandatory"]
    preferred = [s for s in eligible if s.requirement_classification == "preferred"]
    direct_mandatory = [s for s in mandatory if s.classification == "direct_match"]
    direct_preferred = [s for s in preferred if s.classification == "direct_match"]
    related = [s for s in eligible if s.classification == "related_evidence"]

    total_eligible = len(eligible)
    total_direct = len(direct)
    skill_coverage = _pct(total_direct, total_eligible)
    mandatory_coverage = _pct(len(direct_mandatory), len(mandatory))
    preferred_coverage = _pct(len(direct_preferred), len(preferred))

    weighted_total = 2 * len(mandatory) + 1 * len(preferred)
    weighted_matched = 2 * len(direct_mandatory) + 1 * len(direct_preferred)
    weighted_coverage = _pct(weighted_matched, weighted_total)

    if weighted_coverage is None:
        overall = None
        overall_explanation = (
            "The overall estimate is unavailable because no mandatory or preferred requirements "
            "were available to compare."
        )
    else:
        overall = round(0.7 * weighted_coverage + 0.3 * result.semantic_similarity_score, 1)
        overall_explanation = (
            "Experimental document-comparison estimate: 0.7 × weighted coverage "
            f"({weighted_coverage:.1f}%) + 0.3 × Gemini semantic similarity "
            f"({result.semantic_similarity_score:.1f}%). This is not a hiring prediction."
        )

    def coverage_explanation(label: str, matched: int, total: int, value: float | None) -> str:
        if value is None:
            return f"{label} is unavailable because there are no requirements in this category."
        return (
            f"{matched} of {total} {label.lower()} requirements are direct matches. "
            "Related evidence is tracked separately and is not counted here."
        )

    return MetricsOut(
        skill_coverage={
            "value": skill_coverage,
            "matched": total_direct,
            "total": total_eligible,
            "explanation": coverage_explanation(
                "Skill coverage", total_direct, total_eligible, skill_coverage
            ),
        },
        weighted_coverage={
            "value": weighted_coverage,
            "matched": weighted_matched,
            "total": weighted_total,
            "explanation": (
                "Mandatory requirements weigh 2 and preferred requirements weigh 1. "
                f"Matched weight {weighted_matched} of {weighted_total}."
                if weighted_coverage is not None
                else "Weighted coverage is unavailable because there are no mandatory or preferred requirements."
            ),
        },
        mandatory_coverage={
            "value": mandatory_coverage,
            "matched": len(direct_mandatory),
            "total": len(mandatory),
            "explanation": coverage_explanation(
                "Mandatory coverage", len(direct_mandatory), len(mandatory), mandatory_coverage
            ),
        },
        preferred_coverage={
            "value": preferred_coverage,
            "matched": len(direct_preferred),
            "total": len(preferred),
            "explanation": coverage_explanation(
                "Preferred coverage", len(direct_preferred), len(preferred), preferred_coverage
            ),
        },
        semantic_evidence_coverage={
            "direct_match_count": total_direct,
            "related_evidence_count": len(related),
            "note": (
                "Direct matches establish the requirement from resume evidence. Related evidence is "
                "supporting but not equivalent, so it is never counted as a direct match."
            ),
        },
        overall_estimate=overall,
        overall_explanation=overall_explanation,
        disclaimer=DISCLAIMER,
    )


async def create_analysis(db: Session, user: User, payload: AnalysisRequest) -> AnalysisDetailOut:
    resume = resume_service.get_resume_model(db, user, payload.resume_id)
    job = get_job_model(db, user, payload.job_id)
    requirements = list(job.requirements)

    eligible = [r for r in requirements if r.classification in ("mandatory", "preferred")]
    if not eligible:
        raise AppError(
            "This job has no mandatory or preferred requirements yet. "
            "Run AI requirement extraction and review the requirements before analyzing."
        )

    revision_of = None
    version = 1
    if payload.revision_of_id is not None:
        revision_of = get_analysis_model(db, user, payload.revision_of_id)
        version = revision_of.version + 1

    result = await semantic_analysis_service.compare_resume_to_job(
        resume.extracted_text, job, requirements
    )
    metrics = compute_metrics(result)

    requirement_by_id = {str(req.id): req for req in requirements}
    summary = {
        "overall_assessment": result.overall_assessment,
        "key_strengths": result.key_strengths,
        "critical_gaps": result.critical_gaps,
        "document_truncated": (
            len(resume.extracted_text) > settings.max_ai_text_chars
            or len(job.description) > settings.max_ai_text_chars
        ),
        "disclaimer": DISCLAIMER,
    }

    analysis = Analysis(
        user_id=user.id,
        resume_id=resume.id,
        job_id=job.id,
        revision_of_id=revision_of.id if revision_of else None,
        version=version,
        semantic_similarity_score=result.semantic_similarity_score,
        semantic_similarity_explanation=result.semantic_similarity_explanation,
        metrics=metrics.model_dump(),
        summary=summary,
        model_name=gemini_service.model,
    )
    db.add(analysis)
    db.flush()

    for index, skill in enumerate(result.skills):
        req = requirement_by_id.get(str(skill.requirement_id))
        db.add(
            AnalysisSkill(
                analysis_id=analysis.id,
                requirement_id=req.id if req else None,
                skill_name=skill.skill_name,
                category=skill.category,
                requirement_classification=req.classification if req else skill.requirement_classification,
                classification=skill.classification,
                resume_evidence=skill.resume_evidence,
                job_evidence=skill.job_evidence,
                explanation=skill.explanation,
                confidence=skill.confidence,
                suggested_action=skill.suggested_action,
                order_index=index,
            )
        )

    db.commit()
    db.refresh(analysis)
    logger.info(
        "Analysis created id=%s version=%d requirements=%d model=%s",
        analysis.id,
        version,
        len(result.skills),
        analysis.model_name,
    )
    return get_analysis(db, user, analysis.id)


def _summary_from_model(analysis: Analysis) -> AnalysisSummaryOut:
    metrics = analysis.metrics or {}
    skills = analysis.skills
    return AnalysisSummaryOut(
        id=analysis.id,
        resume_id=analysis.resume_id,
        job_id=analysis.job_id,
        resume_filename=analysis.resume.original_filename if analysis.resume else "",
        job_title=analysis.job.title if analysis.job else "",
        job_company=analysis.job.company if analysis.job else None,
        version=analysis.version,
        revision_of_id=analysis.revision_of_id,
        semantic_similarity_score=analysis.semantic_similarity_score,
        overall_estimate=metrics.get("overall_estimate"),
        weighted_coverage=(metrics.get("weighted_coverage") or {}).get("value"),
        mandatory_coverage=(metrics.get("mandatory_coverage") or {}).get("value"),
        preferred_coverage=(metrics.get("preferred_coverage") or {}).get("value"),
        direct_matches=sum(1 for s in skills if s.classification == "direct_match"),
        related_evidence=sum(1 for s in skills if s.classification == "related_evidence"),
        not_detected=sum(1 for s in skills if s.classification == "not_detected"),
        needs_review=sum(1 for s in skills if s.classification == "needs_review"),
        created_at=analysis.created_at,
    )


def get_analysis(db: Session, user: User, analysis_id: UUID) -> AnalysisDetailOut:
    analysis = get_analysis_model(db, user, analysis_id)
    summary = _summary_from_model(analysis)
    return AnalysisDetailOut(
        **summary.model_dump(),
        semantic_similarity_explanation=analysis.semantic_similarity_explanation,
        metrics=MetricsOut.model_validate(analysis.metrics),
        summary=analysis.summary,
        model_name=analysis.model_name,
        skills=[AnalysisSkillOut.model_validate(s) for s in analysis.skills],
    )


def list_analyses(db: Session, user: User) -> AnalysisListResponse:
    analyses = db.scalars(
        select(Analysis)
        .options(
            selectinload(Analysis.skills),
            selectinload(Analysis.resume),
            selectinload(Analysis.job),
        )
        .where(Analysis.user_id == user.id)
        .order_by(Analysis.created_at.desc())
    ).all()
    return AnalysisListResponse(
        items=[_summary_from_model(a) for a in analyses],
        total=len(analyses),
    )


def delete_analysis(db: Session, user: User, analysis_id: UUID) -> None:
    analysis = get_analysis_model(db, user, analysis_id)
    db.delete(analysis)
    db.commit()



def compare_analyses(
    db: Session,
    user: User,
    first_id: UUID,
    second_id: UUID,
) -> AnalysisComparison:
    first = get_analysis(db, user, first_id)
    second = get_analysis(db, user, second_id)

    def delta(a: float | None, b: float | None) -> float | None:
        if a is None or b is None:
            return None
        return round(b - a, 1)

    # Calculate metric differences: target minus baseline.
    deltas = {
        "overall_estimate": delta(
            first.overall_estimate, second.overall_estimate
        ),
        "weighted_coverage": delta(
            first.weighted_coverage, second.weighted_coverage
        ),
        "mandatory_coverage": delta(
            first.mandatory_coverage, second.mandatory_coverage
        ),
        "preferred_coverage": delta(
            first.preferred_coverage, second.preferred_coverage
        ),
        "semantic_similarity_score": delta(
            first.semantic_similarity_score,
            second.semantic_similarity_score,
        ),
        "direct_matches": float(
            second.direct_matches - first.direct_matches
        ),
        "related_evidence": float(
            second.related_evidence - first.related_evidence
        ),
        "not_detected": float(
            second.not_detected - first.not_detected
        ),
        "needs_review": float(
            second.needs_review - first.needs_review
        ),
    }

    # Compare classifications using authoritative requirement IDs.
    # Related evidence is not treated as a direct match.
    classification_rank = {
        "not_detected": 0,
        "needs_review": 1,
        "related_evidence": 2,
        "direct_match": 3,
    }

    base_skills = {
        skill.requirement_id: skill
        for skill in first.skills
        if skill.requirement_id is not None
    }

    target_skills = {
        skill.requirement_id: skill
        for skill in second.skills
        if skill.requirement_id is not None
    }

    improvements = []
    regressions = []
    unchanged = []

    for requirement_id, base_skill in base_skills.items():
        target_skill = target_skills.get(requirement_id)

        # Only compare requirements present in both snapshots.
        if target_skill is None:
            continue

        old_classification = base_skill.classification
        new_classification = target_skill.classification

        old_rank = classification_rank[old_classification]
        new_rank = classification_rank[new_classification]

        description = (
            f"{base_skill.skill_name}: "
            f"{old_classification} → {new_classification}"
        )

        if new_rank > old_rank:
            improvements.append(description)
        elif new_rank < old_rank:
            regressions.append(description)
        else:
            unchanged.append(description)

    return AnalysisComparison(
        base=first,
        target=second,
        deltas=deltas,
        improvements=improvements,
        regressions=regressions,
        unchanged=unchanged,
    )



def dashboard(db: Session, user: User) -> DashboardOut:
    total_resumes = db.scalar(
        select(func.count()).select_from(Resume).where(Resume.user_id == user.id)
    ) or 0
    total_jobs = db.scalar(select(func.count()).select_from(Job).where(Job.user_id == user.id)) or 0
    total_analyses = db.scalar(
        select(func.count()).select_from(Analysis).where(Analysis.user_id == user.id)
    ) or 0

    recent = db.scalars(
        select(Analysis)
        .options(
            selectinload(Analysis.skills),
            selectinload(Analysis.resume),
            selectinload(Analysis.job),
        )
        .where(Analysis.user_id == user.id)
        .order_by(Analysis.created_at.desc())
        .limit(20)
    ).all()

    latest = recent[0] if recent else None
    latest_summary = _summary_from_model(latest) if latest else None

    categories: Counter[str] = Counter()
    if latest is not None:
        for skill in latest.skills:
            categories[(skill.category or "General")[:120]] += 1

    trend = [
        TrendPoint(
            id=a.id,
            created_at=a.created_at,
            overall_estimate=(a.metrics or {}).get("overall_estimate"),
            weighted_coverage=((a.metrics or {}).get("weighted_coverage") or {}).get("value"),
            mandatory_coverage=((a.metrics or {}).get("mandatory_coverage") or {}).get("value"),
            job_title=a.job.title if a.job else "",
        )
        for a in reversed(recent[:10])
    ]

    activity_rows = db.execute(
        select(TopicProgress, RoadmapTopic, LearningRoadmap)
        .join(RoadmapTopic, TopicProgress.topic_id == RoadmapTopic.id)
        .join(LearningRoadmap, RoadmapTopic.roadmap_id == LearningRoadmap.id)
        .where(TopicProgress.user_id == user.id, TopicProgress.status == "completed")
        .order_by(TopicProgress.completed_at.desc())
        .limit(5)
    ).all()
    learning_activity = [
        LearningActivityItem(
            topic_title=topic.title,
            roadmap_title=roadmap.title,
            completed_at=progress.completed_at,
        )
        for progress, topic, roadmap in activity_rows
    ]

    return DashboardOut(
        total_resumes=total_resumes,
        total_jobs=total_jobs,
        total_analyses=total_analyses,
        latest_analysis=latest_summary,
        category_distribution=[
            CategoryCount(category=name, count=count) for name, count in categories.most_common()
        ],
        trend=trend,
        recent_analyses=[_summary_from_model(a) for a in recent[:5]],
        recent_learning_activity=learning_activity,
    )

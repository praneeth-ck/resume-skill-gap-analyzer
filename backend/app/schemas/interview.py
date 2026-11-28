"""Schemas for practice interview questions, sessions and answer evaluations."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.learning import ExperienceLevel

QuestionCategory = Literal[
    "Technical", "Resume-based", "Project-based", "Job description-based",
    "Scenario-based", "HR and behavioral",
]
Difficulty = Literal["easy", "medium", "hard"]


class GenerateQuestionsIn(BaseModel):
    resume_id: str = Field(min_length=1)
    job_id: str = Field(min_length=1)
    role: str = ""
    experience_level: ExperienceLevel = "beginner"
    difficulty: Difficulty = "medium"
    question_count: int = Field(default=5, ge=1, le=10)
    categories: list[QuestionCategory] = Field(default_factory=list)

    @field_validator("categories")
    @classmethod
    def _unique_categories(cls, values: list[QuestionCategory]) -> list[QuestionCategory]:
        return list(dict.fromkeys(values))[:6]


class GeneratedQuestionItem(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    category: QuestionCategory
    difficulty: Difficulty = "medium"
    relevance: str = ""
    concepts: list[str] = Field(default_factory=list)
    sample_answer: str = ""
    related_skills: list[str] = Field(default_factory=list)
    follow_up: str = ""

    @field_validator("concepts", "related_skills")
    @classmethod
    def _clean(cls, values: list[str]) -> list[str]:
        return [item for item in values if isinstance(item, str) and item.strip()][:10]


class InterviewQuestionOut(GeneratedQuestionItem):
    id: str


class GeneratedQuestions(BaseModel):
    questions: list[GeneratedQuestionItem] = Field(default_factory=list)
    notice: str = (
        "These are practice questions generated from your resume and the selected job description. "
        "They are not predictions of real interview questions."
    )
    source: Literal["gemini", "fallback"] = "gemini"


class InterviewSessionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    resume_id: str | None
    job_id: str | None
    role: str
    experience_level: str
    difficulty: str
    questions: list[InterviewQuestionOut] = Field(default_factory=list)
    notice: str = ""
    created_at: datetime


class EvaluateAnswerIn(BaseModel):
    question_id: str = Field(min_length=1)
    answer: str = Field(min_length=1, max_length=8000)


class AnswerEvaluation(BaseModel):
    technical_correctness: str = ""
    conceptual_understanding: str = ""
    completeness: str = ""
    clarity: str = ""
    missing_concepts: list[str] = Field(default_factory=list)
    improvement_suggestions: list[str] = Field(default_factory=list)
    suggested_answer: str = ""
    follow_up_question: str = ""
    answer_quality_score: int | None = Field(default=None, ge=0, le=100)

    @field_validator("missing_concepts", "improvement_suggestions")
    @classmethod
    def _clean(cls, values: list[str]) -> list[str]:
        return [item for item in values if isinstance(item, str) and item.strip()][:10]


class EvaluationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    session_id: str
    question_id: str
    question: str
    answer_preview: str
    evaluation: AnswerEvaluation
    notice: str = (
        "Any answer-quality score is educational feedback only, not a hiring prediction or an "
        "objective assessment of interview performance."
    )
    source: Literal["gemini", "fallback"] = "gemini"
    created_at: datetime


class InterviewHistoryOut(BaseModel):
    items: list[InterviewSessionOut]
    total: int

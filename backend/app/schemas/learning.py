"""Schemas for AI learning recommendations, roadmaps and progress tracking."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.ai_analysis import TrustedResource

ExperienceLevel = Literal["beginner", "intermediate", "advanced"]


class AIRecommendation(BaseModel):
    skill: str = Field(min_length=1, max_length=120)
    why_it_matters: str = ""
    beginner_topics: list[str] = Field(default_factory=list)
    intermediate_topics: list[str] = Field(default_factory=list)
    advanced_topics: list[str] = Field(default_factory=list)
    exercises: list[str] = Field(default_factory=list)
    portfolio_projects: list[str] = Field(default_factory=list)
    estimated_duration: str = ""
    resources: list[TrustedResource] = Field(default_factory=list)
    milestones: list[str] = Field(default_factory=list)

    @field_validator(
        "beginner_topics", "intermediate_topics", "advanced_topics",
        "exercises", "portfolio_projects", "milestones",
    )
    @classmethod
    def _clean_list(cls, values: list[str]) -> list[str]:
        return [item for item in values if isinstance(item, str) and item.strip()][:12]


class AIRecommendationResult(BaseModel):
    recommendations: list[AIRecommendation] = Field(default_factory=list)
    priority_order: list[str] = Field(default_factory=list)
    notice: str = (
        "A recommended skill is not an acquired skill. Complete the work and confirm your own "
        "proficiency before adding anything to your resume."
    )
    source: Literal["gemini", "fallback"] = "gemini"


class RoadmapTopic(BaseModel):
    key: str = Field(min_length=1, max_length=120)
    title: str = Field(min_length=1, max_length=200)
    week: int = Field(default=1, ge=1, le=104)
    topics: list[str] = Field(default_factory=list)
    exercise: str = ""
    mini_project: str = ""
    milestone: str = ""
    duration: str = ""
    resources: list[TrustedResource] = Field(default_factory=list)
    completed: bool = False
    completed_at: datetime | None = None


class RoadmapPhase(BaseModel):
    phase: str = Field(min_length=1, max_length=200)
    focus: str = ""
    priority: Literal["mandatory", "related", "preferred", "supplementary"] = "preferred"
    topics: list[RoadmapTopic] = Field(default_factory=list)


class RoadmapCreate(BaseModel):
    resume_id: str = Field(min_length=1)
    job_id: str = Field(min_length=1)
    analysis_id: str | None = None
    experience_level: ExperienceLevel = "beginner"
    weeks: int = Field(default=4, ge=1, le=16)


class RoadmapOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    resume_id: str | None
    job_id: str | None
    title: str
    priority_skills: list = Field(default_factory=list)
    phases: list[RoadmapPhase] = Field(default_factory=list)
    notice: str = ""
    created_at: datetime
    updated_at: datetime


class RoadmapListOut(BaseModel):
    items: list[RoadmapOut]
    total: int


class ProgressUpdateIn(BaseModel):
    topic_key: str = Field(min_length=1, max_length=120)
    completed: bool


class ProgressOut(BaseModel):
    topic_key: str
    completed: bool
    completed_at: datetime | None = None


class RoadmapProgressOut(BaseModel):
    roadmap_id: str
    items: list[ProgressOut]
    completed_count: int
    total_count: int
    notice: str = (
        "Completing a learning topic records study progress only. It does not mark the skill as "
        "acquired; confirm your proficiency separately."
    )

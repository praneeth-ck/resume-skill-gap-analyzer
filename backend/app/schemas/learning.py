from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

from app.schemas.ai import LearningResourceAI


class RoadmapGenerateRequest(BaseModel):
    analysis_id: UUID


class RoadmapTopicOut(BaseModel):
    id: UUID
    title: str
    description: str
    learning_objective: str
    resources: list
    estimated_duration: str
    order_index: int
    completed: bool = False
    completed_at: datetime | None = None


class RoadmapPhaseOut(BaseModel):
    id: UUID
    title: str
    description: str
    order_index: int
    learning_objectives: list
    exercises: list
    practical_projects: list
    resources: list
    estimated_duration: str
    completion_criteria: str
    topics: list[RoadmapTopicOut]


class RoadmapSummaryOut(BaseModel):
    id: UUID
    title: str
    description: str
    analysis_id: UUID | None
    created_at: datetime
    total_topics: int
    completed_topics: int
    progress_percent: float


class RoadmapOut(RoadmapSummaryOut):
    phases: list[RoadmapPhaseOut]
    disclaimer: str


class RoadmapListResponse(BaseModel):
    items: list[RoadmapSummaryOut]
    total: int


class RoadmapProgressOut(BaseModel):
    roadmap_id: UUID
    total_topics: int
    completed_topics: int
    progress_percent: float
    topics: list[RoadmapTopicOut]
    disclaimer: str


class ProgressUpdateRequest(BaseModel):
    topic_id: UUID
    completed: bool = Field(default=True)


class ProgressUpdateResponse(BaseModel):
    roadmap_id: UUID
    topic_id: UUID
    completed: bool
    total_topics: int
    completed_topics: int
    progress_percent: float
    disclaimer: str


class RoadmapAITopic(BaseModel):
    title: str
    description: str
    learning_objective: str
    resources: list[LearningResourceAI]
    estimated_duration: str


class RoadmapAIPhase(BaseModel):
    phase_title: str
    description: str
    learning_objectives: list[str]
    exercises: list[str]
    practical_projects: list[str]
    resources: list[LearningResourceAI]
    estimated_duration: str
    completion_criteria: str
    topics: list[RoadmapAITopic]


class RoadmapAI(BaseModel):
    title: str
    description: str
    phases: list[RoadmapAIPhase]

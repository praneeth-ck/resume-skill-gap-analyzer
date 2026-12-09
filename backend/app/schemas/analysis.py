from __future__ import annotations

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict

SkillClassification = Literal["direct_match", "related_evidence", "not_detected", "needs_review"]
ConfidenceLevel = Literal["high", "medium", "low"]


class CoverageMetric(BaseModel):
    value: float | None
    matched: int | None = None
    total: int | None = None
    explanation: str


class SemanticEvidenceMetric(BaseModel):
    direct_match_count: int
    related_evidence_count: int
    note: str


class MetricsOut(BaseModel):
    skill_coverage: CoverageMetric
    weighted_coverage: CoverageMetric
    mandatory_coverage: CoverageMetric
    preferred_coverage: CoverageMetric
    semantic_evidence_coverage: SemanticEvidenceMetric
    overall_estimate: float | None
    overall_explanation: str
    disclaimer: str


class AnalysisRequest(BaseModel):
    resume_id: UUID
    job_id: UUID
    revision_of_id: UUID | None = None


class AnalysisSkillOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    requirement_id: UUID | None
    skill_name: str
    category: str | None
    requirement_classification: str
    classification: SkillClassification
    resume_evidence: str
    job_evidence: str
    explanation: str
    confidence: ConfidenceLevel
    suggested_action: str


class AnalysisSummaryOut(BaseModel):
    id: UUID
    resume_id: UUID
    job_id: UUID
    resume_filename: str
    job_title: str
    job_company: str | None
    version: int
    revision_of_id: UUID | None
    semantic_similarity_score: float
    overall_estimate: float | None
    weighted_coverage: float | None
    mandatory_coverage: float | None
    preferred_coverage: float | None
    direct_matches: int
    related_evidence: int
    not_detected: int
    needs_review: int
    created_at: datetime


class AnalysisDetailOut(AnalysisSummaryOut):
    semantic_similarity_explanation: str
    metrics: MetricsOut
    summary: dict
    model_name: str
    skills: list[AnalysisSkillOut]


class AnalysisListResponse(BaseModel):
    items: list[AnalysisSummaryOut]
    total: int



class AnalysisComparison(BaseModel):
    base: AnalysisDetailOut
    target: AnalysisDetailOut
    deltas: dict[str, float | None]
    improvements: list[str]
    regressions: list[str]
    unchanged: list[str]



class CategoryCount(BaseModel):
    category: str
    count: int


class TrendPoint(BaseModel):
    id: UUID
    created_at: datetime
    overall_estimate: float | None
    weighted_coverage: float | None
    mandatory_coverage: float | None
    job_title: str


class LearningActivityItem(BaseModel):
    topic_title: str
    roadmap_title: str
    completed_at: datetime | None


class DashboardOut(BaseModel):
    total_resumes: int
    total_jobs: int
    total_analyses: int
    latest_analysis: AnalysisSummaryOut | None
    category_distribution: list[CategoryCount]
    trend: list[TrendPoint]
    recent_analyses: list[AnalysisSummaryOut]
    recent_learning_activity: list[LearningActivityItem]

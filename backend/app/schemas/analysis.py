"""Analysis and dashboard response schemas."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class AnalysisCreate(BaseModel):
    resume_id: str = Field(min_length=1)
    job_id: str = Field(min_length=1)


class AnalysisOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    resume_id: str | None
    job_id: str | None
    resume_filename: str
    job_title: str
    matching_skills: list = []
    missing_skills: list = []
    additional_skills: list = []
    matching_mandatory: list = []
    missing_mandatory: list = []
    matching_preferred: list = []
    missing_preferred: list = []
    category_coverage: list = []
    skill_coverage: float = 0.0
    weighted_coverage: float = 0.0
    mandatory_coverage: float = 0.0
    preferred_coverage: float = 0.0
    text_similarity: float = 0.0
    overall_score: float = 0.0
    recommendations: list = []
    notes: list = []
    created_at: datetime


class AnalysisList(BaseModel):
    items: list[AnalysisOut]
    total: int


class DashboardOut(BaseModel):
    total_resumes: int
    total_jobs: int
    total_analyses: int
    average_score: float
    recent_analyses: list[AnalysisOut]
    coverage_trend: list[dict]
    category_averages: list[dict]
    latest_skill_groups: dict


class ComparisonOut(BaseModel):
    first: AnalysisOut
    second: AnalysisOut
    deltas: dict[str, float]

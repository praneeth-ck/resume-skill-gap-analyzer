from __future__ import annotations

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

RequirementType = Literal[
    "mandatory",
    "preferred",
    "responsibility",
    "technical",
    "tool",
    "soft",
    "experience",
    "education",
    "certification",
    "other",
]
SkillClassification = Literal["direct_match", "related_evidence", "not_detected", "needs_review"]


class AIStatusOut(BaseModel):
    enabled: bool
    configured: bool
    available: bool
    model: str
    message: str


# ---------------------------------------------------------------------------
# Gemini structured-output contracts (validated before anything is persisted)
# ---------------------------------------------------------------------------
class AIRequirementItem(BaseModel):
    name: str
    classification: RequirementType
    category: str | None = None
    details: str | None = None


class JobRequirementsAI(BaseModel):
    requirements: list[AIRequirementItem]


class SemanticSkillAI(BaseModel):
    requirement_id: str
    skill_name: str
    category: str | None = None
    requirement_classification: str
    classification: SkillClassification
    resume_evidence: str
    job_evidence: str
    explanation: str
    confidence: Literal["high", "medium", "low"]
    suggested_action: str


class SemanticAnalysisAI(BaseModel):
    semantic_similarity_score: float = Field(ge=0, le=100)
    semantic_similarity_explanation: str
    overall_assessment: str
    key_strengths: list[str]
    critical_gaps: list[str]
    skills: list[SemanticSkillAI]


class GapExplanationAI(BaseModel):
    skill_name: str
    why_it_matters: str
    current_resume_evidence: str
    missing_evidence: str
    related_evidence_exists: bool
    related_evidence_notes: str
    learning_direction: str
    practical_example: str


class ExplanationsAI(BaseModel):
    items: list[GapExplanationAI]


class LearningResourceAI(BaseModel):
    title: str
    url: str | None = None
    search_query: str | None = None


class RecommendationAI(BaseModel):
    skill_or_topic: str
    priority: Literal["high", "medium", "low"]
    reason: str
    learning_objectives: list[str]
    prerequisites: list[str]
    resources: list[LearningResourceAI]
    practice_exercises: list[str]
    practical_projects: list[str]
    estimated_effort: str
    expected_outcomes: list[str]


class RecommendationsAI(BaseModel):
    recommendations: list[RecommendationAI]


class ResumeSuggestionAI(BaseModel):
    section: str
    original_text: str
    suggested_wording: str
    reason: str
    evidence: str
    category: Literal[
        "clarity",
        "impact",
        "specificity",
        "structure",
        "keywords",
        "formatting",
        "completeness",
    ]


class ResumeImprovementsAI(BaseModel):
    suggestions: list[ResumeSuggestionAI]


class ResumeSectionAI(BaseModel):
    section_name: str
    observations: list[str]
    strengths: list[str]
    missing_information: list[str]
    clarity_improvements: list[str]
    recommendations: list[str]


class SectionAnalysisAI(BaseModel):
    sections: list[ResumeSectionAI]


class InterviewQuestionAI(BaseModel):
    category: Literal["technical", "behavioral", "situational", "project", "problem_solving"]
    question: str
    rationale: str


class InterviewGenerationAI(BaseModel):
    title: str
    questions: list[InterviewQuestionAI]


class InterviewEvaluationAI(BaseModel):
    question_id: str
    strengths: list[str]
    improvements: list[str]
    technical_accuracy: str
    missing_points: list[str]
    suggested_structure: list[str]
    follow_up_topics: list[str]


class InterviewEvaluationsAI(BaseModel):
    evaluations: list[InterviewEvaluationAI]


# ---------------------------------------------------------------------------
# Request / response contracts for AI endpoints
# ---------------------------------------------------------------------------
class AnalysisAIRequest(BaseModel):
    analysis_id: UUID


class SemanticAnalysisRequest(BaseModel):
    resume_id: UUID
    job_id: UUID


class ResumeAIRequest(BaseModel):
    resume_id: UUID
    analysis_id: UUID | None = None


class ResumeSectionRequest(BaseModel):
    resume_id: UUID


class SemanticAnalysisResponse(BaseModel):
    semantic_similarity_score: float
    semantic_similarity_explanation: str
    overall_assessment: str
    key_strengths: list[str]
    critical_gaps: list[str]
    skills: list[SemanticSkillAI]


class AISuggestionReviewOut(BaseModel):
    id: UUID
    item_key: str
    status: str
    edited_text: str | None


class AIResultOut(BaseModel):
    id: UUID
    result_type: str
    title: str
    payload: dict
    model_name: str
    analysis_id: UUID | None
    resume_id: UUID | None
    job_id: UUID | None
    created_at: datetime
    reviews: list[AISuggestionReviewOut] = []


class AIResultListResponse(BaseModel):
    items: list[AIResultOut]
    total: int


class SuggestionReviewRequest(BaseModel):
    status: Literal["pending", "accepted", "rejected", "edited"]
    edited_text: str | None = None

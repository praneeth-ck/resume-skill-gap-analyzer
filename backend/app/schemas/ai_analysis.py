"""Pydantic contracts for structured Gemini output (semantic, explanations, resume)."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

TRUSTED_URL_DOMAINS = (
    "docs.python.org",
    "developer.mozilla.org",
    "react.dev",
    "fastapi.tiangolo.com",
    "www.postgresql.org",
    "postgresql.org",
    "docs.docker.com",
    "kubernetes.io",
    "git-scm.com",
    "nodejs.org",
    "typescriptlang.org",
    "developer.android.com",
    "docs.aws.amazon.com",
    "aws.amazon.com",
    "scikit-learn.org",
    "spacy.io",
    "www.typescriptlang.org",
)

RequirementType = Literal["mandatory", "preferred"]
Classification = Literal["Direct Match", "Related Evidence", "Not Detected", "Needs Review"]


class TrustedResource(BaseModel):
    """Resource name/search term with an optional allow-listed official URL."""

    title: str = Field(min_length=1, max_length=200)
    search_term: str = ""
    url: str | None = None

    @field_validator("url")
    @classmethod
    def _only_trusted_urls(cls, value: str | None) -> str | None:
        if not value:
            return None
        value = value.strip()
        if not value.lower().startswith("https://"):
            return None
        host = value.split("/", 3)[2].lower().split(":")[0]
        if host.startswith("www."):
            host = host[4:]
        if any(host == domain or host.endswith("." + domain) for domain in TRUSTED_URL_DOMAINS):
            return value
        # Fabricated or unknown links are downgraded to a search term.
        return None


class SemanticRequirement(BaseModel):
    skill: str = Field(min_length=1, max_length=120)
    category: str = ""
    requirement_type: RequirementType = "preferred"
    classification: Classification
    matching_evidence: list[str] = Field(default_factory=list)
    explanation: str = Field(min_length=1, max_length=1200)
    evidence_strength: str = Field(default="low", max_length=40)
    suggested_clarification: str = ""

    @field_validator("matching_evidence")
    @classmethod
    def _limit_evidence(cls, values: list[str]) -> list[str]:
        return [item for item in values if isinstance(item, str) and item.strip()][:6]


class SemanticAnalysisResult(BaseModel):
    requirements: list[SemanticRequirement] = Field(default_factory=list)
    summary: str = ""
    notice: str = (
        "AI semantic findings are separate from the original text-based detection and scoring. "
        "A skill classified as Not Detected was not supported by the available resume text; it may still be known."
    )
    source: Literal["gemini", "fallback"] = "gemini"


class GapExplanation(BaseModel):
    skill: str = Field(min_length=1, max_length=120)
    requirement_type: RequirementType = "preferred"
    why_required: str = ""
    related_experience: str = ""
    missing_evidence: str = ""
    resume_section: str = ""
    learning_need: str = ""


class ExplanationResult(BaseModel):
    summary: str = ""
    strengths: list[str] = Field(default_factory=list)
    improvement_areas: list[str] = Field(default_factory=list)
    mandatory_explanations: list[GapExplanation] = Field(default_factory=list)
    preferred_explanations: list[GapExplanation] = Field(default_factory=list)
    notice: str = (
        "The existing scores measure textual comparison signals only. They are not measures of "
        "candidate quality, employability, or hiring probability."
    )
    source: Literal["gemini", "fallback"] = "gemini"


class ImprovementSuggestion(BaseModel):
    section: str = Field(min_length=1, max_length=120)
    existing_reference: str = ""
    issue: str = ""
    explanation: str = ""
    suggested_version: str = ""
    reason: str = ""


class ImprovementResult(BaseModel):
    suggestions: list[ImprovementSuggestion] = Field(default_factory=list)
    notice: str = (
        "Suggestions only rephrase information already present in your resume. Nothing is added "
        "automatically, and no experience, skill, certification, metric, or qualification is invented."
    )
    source: Literal["gemini", "fallback"] = "gemini"


class SectionObservation(BaseModel):
    section: str = Field(min_length=1, max_length=120)
    present: bool = False
    observations: str = ""
    missing_or_unclear: str = ""
    suggestions: str = ""
    strengths: str = ""


class SectionAnalysisResult(BaseModel):
    sections: list[SectionObservation] = Field(default_factory=list)
    actionable_recommendations: list[str] = Field(default_factory=list)
    strengths: list[str] = Field(default_factory=list)
    notice: str = (
        "Observations are based only on extracted text; visual formatting cannot be fully assessed "
        "from text alone. This is not a hiring or employability score."
    )
    source: Literal["gemini", "fallback"] = "gemini"


class SuggestionReviewIn(BaseModel):
    status: Literal["pending", "accepted", "rejected", "edited"] = "accepted"
    edited_value: str | None = None


class SemanticRequest(BaseModel):
    resume_id: str = Field(min_length=1)
    job_id: str = Field(min_length=1)
    analysis_id: str | None = None


class AnalysisIdRequest(BaseModel):
    analysis_id: str = Field(min_length=1)


class RecommendationRequest(BaseModel):
    analysis_id: str = Field(min_length=1)
    experience_level: Literal["beginner", "intermediate", "advanced"] = "beginner"
    job_role: str = ""


class ResumeRequest(BaseModel):
    resume_id: str = Field(min_length=1)


class ImprovementRequest(BaseModel):
    resume_id: str = Field(min_length=1)
    job_id: str | None = None


class SuggestionReviewOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    result_id: str
    item_key: str
    status: str
    edited_value: str | None
    created_at: datetime


class AIResultOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    analysis_id: str | None
    kind: str
    content: dict
    model: str
    created_at: datetime
    reviews: list[SuggestionReviewOut] = Field(default_factory=list)

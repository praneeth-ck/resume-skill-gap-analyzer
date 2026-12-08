from __future__ import annotations

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

RequirementClassification = Literal[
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


class RequirementInput(BaseModel):
    name: str = Field(min_length=1, max_length=300)
    classification: RequirementClassification
    category: str | None = Field(default=None, max_length=120)
    details: str | None = None


class RequirementOut(RequirementInput):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    is_edited: bool


class JobCreate(BaseModel):
    title: str = Field(min_length=1, max_length=300)
    company: str | None = Field(default=None, max_length=300)
    description: str = Field(min_length=30, max_length=100_000)
    extract_requirements: bool = True


class JobUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=300)
    company: str | None = Field(default=None, max_length=300)
    description: str | None = Field(default=None, min_length=30, max_length=100_000)


class JobSummary(BaseModel):
    id: UUID
    title: str
    company: str | None
    created_at: datetime
    requirement_count: int
    mandatory_count: int
    preferred_count: int


class JobDetail(BaseModel):
    id: UUID
    title: str
    company: str | None
    description: str
    created_at: datetime
    updated_at: datetime
    requirements: list[RequirementOut]


class JobListResponse(BaseModel):
    items: list[JobSummary]
    total: int


class SkillsUpdateRequest(BaseModel):
    requirements: list[RequirementInput] = Field(min_length=0, max_length=300)

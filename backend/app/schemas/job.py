"""Job description schemas."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _clean_skill_list(values: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for value in values:
        cleaned = value.strip()
        if cleaned and cleaned.casefold() not in seen:
            seen.add(cleaned.casefold())
            result.append(cleaned)
    return result


class JobCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    company: str | None = Field(default=None, max_length=200)
    description: str = Field(min_length=10, max_length=100_000)


class JobSkillsUpdate(BaseModel):
    """Manual review of detected skills and their requirement classification."""

    extracted_skills: list[str] = Field(default_factory=list)
    mandatory_skills: list[str] = Field(default_factory=list)
    preferred_skills: list[str] = Field(default_factory=list)

    @field_validator("extracted_skills", "mandatory_skills", "preferred_skills", mode="before")
    @classmethod
    def clean(cls, value):
        return _clean_skill_list(value or [])


class JobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    company: str | None
    description: str
    extracted_skills: list
    mandatory_skills: list
    preferred_skills: list
    created_at: datetime


class JobList(BaseModel):
    items: list[JobOut]
    total: int

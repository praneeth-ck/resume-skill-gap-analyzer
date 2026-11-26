"""Resume schemas."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ResumeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    original_filename: str
    extracted_text: str
    file_type: str
    detected_skills: list = []
    created_at: datetime


class ResumeList(BaseModel):
    items: list[ResumeOut]
    total: int

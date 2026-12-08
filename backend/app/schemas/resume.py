from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class ResumeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    original_filename: str
    file_type: str
    file_size: int
    is_selected: bool
    created_at: datetime


class ResumeDetail(ResumeOut):
    extracted_text: str


class ResumeListResponse(BaseModel):
    items: list[ResumeOut]
    total: int

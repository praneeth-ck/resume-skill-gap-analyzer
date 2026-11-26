"""Stored, immutable analysis results."""

from datetime import datetime
from uuid import uuid4

from sqlalchemy import DateTime, Float, ForeignKey, Index, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models._types import JsonType


def _uuid() -> str:
    return str(uuid4())


class Analysis(Base):
    __tablename__ = "analyses"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    # SET NULL keeps historical results available if a source resume/job is deleted.
    resume_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("resumes.id", ondelete="SET NULL"), nullable=True
    )
    job_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("jobs.id", ondelete="SET NULL"), nullable=True
    )
    resume_filename: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    job_title: Mapped[str] = mapped_column(String(200), nullable=False, default="")
    matching_skills: Mapped[list] = mapped_column(JsonType, nullable=False, default=list)
    missing_skills: Mapped[list] = mapped_column(JsonType, nullable=False, default=list)
    additional_skills: Mapped[list] = mapped_column(JsonType, nullable=False, default=list)
    matching_mandatory: Mapped[list] = mapped_column(JsonType, nullable=False, default=list)
    missing_mandatory: Mapped[list] = mapped_column(JsonType, nullable=False, default=list)
    matching_preferred: Mapped[list] = mapped_column(JsonType, nullable=False, default=list)
    missing_preferred: Mapped[list] = mapped_column(JsonType, nullable=False, default=list)
    category_coverage: Mapped[list] = mapped_column(JsonType, nullable=False, default=list)
    skill_coverage: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    weighted_coverage: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    mandatory_coverage: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    preferred_coverage: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    text_similarity: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    overall_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    recommendations: Mapped[list] = mapped_column(JsonType, nullable=False, default=list)
    notes: Mapped[list] = mapped_column(JsonType, nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    owner: Mapped["User"] = relationship(back_populates="analyses")  # noqa: F821
    resume: Mapped["Resume | None"] = relationship(back_populates="analyses")  # noqa: F821
    job: Mapped["Job | None"] = relationship(back_populates="analyses")  # noqa: F821

    __table_args__ = (Index("ix_analyses_user_created", "user_id", "created_at"),)

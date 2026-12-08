from __future__ import annotations

from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import (
    JSONType,
    Base,
    TimestampMixin,
    UUIDPrimaryKeyMixin,
    UUIDType,
)

if TYPE_CHECKING:
    from app.models.job import Job, JobRequirement
    from app.models.resume import Resume
    from app.models.user import User


class Analysis(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "analyses"

    user_id: Mapped[UUID] = mapped_column(
        UUIDType, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    resume_id: Mapped[UUID] = mapped_column(
        UUIDType, ForeignKey("resumes.id", ondelete="CASCADE"), index=True, nullable=False
    )
    job_id: Mapped[UUID] = mapped_column(
        UUIDType, ForeignKey("jobs.id", ondelete="CASCADE"), index=True, nullable=False
    )
    revision_of_id: Mapped[UUID | None] = mapped_column(
        UUIDType, ForeignKey("analyses.id", ondelete="SET NULL"), nullable=True
    )
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    semantic_similarity_score: Mapped[float] = mapped_column(Float, nullable=False)
    semantic_similarity_explanation: Mapped[str] = mapped_column(Text, nullable=False)
    metrics: Mapped[dict] = mapped_column(JSONType, nullable=False)
    summary: Mapped[dict] = mapped_column(JSONType, nullable=False)
    model_name: Mapped[str] = mapped_column(String(120), nullable=False)

    user: Mapped["User"] = relationship(back_populates="analyses")
    resume: Mapped["Resume"] = relationship()
    job: Mapped["Job"] = relationship()
    skills: Mapped[list["AnalysisSkill"]] = relationship(
        back_populates="analysis",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="AnalysisSkill.order_index",
    )


class AnalysisSkill(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "analysis_skills"

    analysis_id: Mapped[UUID] = mapped_column(
        UUIDType, ForeignKey("analyses.id", ondelete="CASCADE"), index=True, nullable=False
    )
    requirement_id: Mapped[UUID | None] = mapped_column(
        UUIDType, ForeignKey("job_requirements.id", ondelete="SET NULL"), nullable=True
    )

    # Snapshot fields: analyses are immutable even if job requirements change later.
    skill_name: Mapped[str] = mapped_column(String(300), nullable=False)
    category: Mapped[str | None] = mapped_column(String(120), nullable=True)
    requirement_classification: Mapped[str] = mapped_column(String(40), nullable=False)
    classification: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    resume_evidence: Mapped[str] = mapped_column(Text, default="", nullable=False)
    job_evidence: Mapped[str] = mapped_column(Text, default="", nullable=False)
    explanation: Mapped[str] = mapped_column(Text, default="", nullable=False)
    confidence: Mapped[str] = mapped_column(String(20), default="medium", nullable=False)
    suggested_action: Mapped[str] = mapped_column(Text, default="", nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    analysis: Mapped["Analysis"] = relationship(back_populates="skills")

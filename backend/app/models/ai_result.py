from __future__ import annotations

from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import (
    JSONType,
    Base,
    TimestampMixin,
    UUIDPrimaryKeyMixin,
    UUIDType,
)

if TYPE_CHECKING:
    from app.models.user import User


class AIResult(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "ai_results"

    user_id: Mapped[UUID] = mapped_column(
        UUIDType, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    analysis_id: Mapped[UUID | None] = mapped_column(
        UUIDType, ForeignKey("analyses.id", ondelete="SET NULL"), index=True, nullable=True
    )
    resume_id: Mapped[UUID | None] = mapped_column(
        UUIDType, ForeignKey("resumes.id", ondelete="SET NULL"), nullable=True
    )
    job_id: Mapped[UUID | None] = mapped_column(
        UUIDType, ForeignKey("jobs.id", ondelete="SET NULL"), nullable=True
    )
    result_type: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    payload: Mapped[dict] = mapped_column(JSONType, nullable=False)
    model_name: Mapped[str] = mapped_column(String(120), nullable=False)

    user: Mapped["User"] = relationship()
    reviews: Mapped[list["AISuggestionReview"]] = relationship(
        back_populates="ai_result",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class AISuggestionReview(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "ai_suggestion_reviews"
    __table_args__ = (
        UniqueConstraint("ai_result_id", "item_key", name="uq_ai_review_item"),
    )

    ai_result_id: Mapped[UUID] = mapped_column(
        UUIDType, ForeignKey("ai_results.id", ondelete="CASCADE"), index=True, nullable=False
    )
    item_key: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False)
    edited_text: Mapped[str | None] = mapped_column(Text, nullable=True)

    ai_result: Mapped["AIResult"] = relationship(back_populates="reviews")

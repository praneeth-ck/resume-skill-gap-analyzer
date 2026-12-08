from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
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


class InterviewSession(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "interview_sessions"

    user_id: Mapped[UUID] = mapped_column(
        UUIDType, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    analysis_id: Mapped[UUID | None] = mapped_column(
        UUIDType, ForeignKey("analyses.id", ondelete="SET NULL"), index=True, nullable=True
    )
    job_id: Mapped[UUID | None] = mapped_column(
        UUIDType, ForeignKey("jobs.id", ondelete="SET NULL"), nullable=True
    )
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="active", nullable=False)
    model_name: Mapped[str] = mapped_column(String(120), nullable=False)

    user: Mapped["User"] = relationship(back_populates="interview_sessions")
    questions: Mapped[list["InterviewQuestion"]] = relationship(
        back_populates="session",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="InterviewQuestion.order_index",
    )
    answers: Mapped[list["InterviewAnswer"]] = relationship(
        back_populates="session",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="InterviewAnswer.created_at",
    )


class InterviewQuestion(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "interview_questions"

    session_id: Mapped[UUID] = mapped_column(
        UUIDType, ForeignKey("interview_sessions.id", ondelete="CASCADE"), index=True, nullable=False
    )
    category: Mapped[str] = mapped_column(String(40), nullable=False)
    question: Mapped[str] = mapped_column(Text, nullable=False)
    rationale: Mapped[str] = mapped_column(Text, default="", nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    session: Mapped["InterviewSession"] = relationship(back_populates="questions")


class InterviewAnswer(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "interview_answers"

    session_id: Mapped[UUID] = mapped_column(
        UUIDType, ForeignKey("interview_sessions.id", ondelete="CASCADE"), index=True, nullable=False
    )
    question_id: Mapped[UUID] = mapped_column(
        UUIDType, ForeignKey("interview_questions.id", ondelete="CASCADE"), index=True, nullable=False
    )
    answer_text: Mapped[str] = mapped_column(Text, nullable=False)
    strengths: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    improvements: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    technical_accuracy: Mapped[str] = mapped_column(Text, default="", nullable=False)
    missing_points: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    suggested_structure: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    follow_up_topics: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    evaluated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    session: Mapped["InterviewSession"] = relationship(back_populates="answers")

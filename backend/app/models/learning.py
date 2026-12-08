from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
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


class LearningRoadmap(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "learning_roadmaps"

    user_id: Mapped[UUID] = mapped_column(
        UUIDType, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    analysis_id: Mapped[UUID | None] = mapped_column(
        UUIDType, ForeignKey("analyses.id", ondelete="SET NULL"), index=True, nullable=True
    )
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    model_name: Mapped[str] = mapped_column(String(120), nullable=False)

    user: Mapped["User"] = relationship(back_populates="roadmaps")
    phases: Mapped[list["RoadmapPhase"]] = relationship(
        back_populates="roadmap",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="RoadmapPhase.order_index",
    )


class RoadmapPhase(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "roadmap_phases"

    roadmap_id: Mapped[UUID] = mapped_column(
        UUIDType, ForeignKey("learning_roadmaps.id", ondelete="CASCADE"), index=True, nullable=False
    )
    order_index: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    learning_objectives: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    exercises: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    practical_projects: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    resources: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    estimated_duration: Mapped[str] = mapped_column(String(120), nullable=False)
    completion_criteria: Mapped[str] = mapped_column(Text, nullable=False)

    roadmap: Mapped["LearningRoadmap"] = relationship(back_populates="phases")
    topics: Mapped[list["RoadmapTopic"]] = relationship(
        back_populates="phase",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="RoadmapTopic.order_index",
    )


class RoadmapTopic(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "roadmap_topics"

    roadmap_id: Mapped[UUID] = mapped_column(
        UUIDType, ForeignKey("learning_roadmaps.id", ondelete="CASCADE"), index=True, nullable=False
    )
    phase_id: Mapped[UUID] = mapped_column(
        UUIDType, ForeignKey("roadmap_phases.id", ondelete="CASCADE"), index=True, nullable=False
    )
    order_index: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    learning_objective: Mapped[str] = mapped_column(Text, default="", nullable=False)
    resources: Mapped[list] = mapped_column(JSONType, default=list, nullable=False)
    estimated_duration: Mapped[str] = mapped_column(String(120), default="", nullable=False)

    phase: Mapped["RoadmapPhase"] = relationship(back_populates="topics")
    progress: Mapped[list["TopicProgress"]] = relationship(
        back_populates="topic",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class TopicProgress(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "topic_progress"
    __table_args__ = (UniqueConstraint("topic_id", "user_id", name="uq_topic_progress_user"),)

    topic_id: Mapped[UUID] = mapped_column(
        UUIDType, ForeignKey("roadmap_topics.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_id: Mapped[UUID] = mapped_column(
        UUIDType, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    status: Mapped[str] = mapped_column(String(20), default="completed", nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    topic: Mapped["RoadmapTopic"] = relationship(back_populates="progress")

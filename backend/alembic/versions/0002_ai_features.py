"""AI features: stored AI results, reviews, roadmaps, progress and interviews.

Revision ID: 0002_ai_features
Revises: 0001_initial
Create Date: 2026-11-27
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0002_ai_features"
down_revision = "0001_initial"
branch_labels = None
depends_on = None

JSON_TYPE = sa.JSON().with_variant(postgresql.JSONB(), "postgresql")


def upgrade() -> None:
    op.create_table(
        "ai_analysis_results",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("analysis_id", sa.String(36), sa.ForeignKey("analyses.id", ondelete="SET NULL"), nullable=True),
        sa.Column("kind", sa.String(40), nullable=False),
        sa.Column("content", JSON_TYPE, nullable=False, server_default="{}"),
        sa.Column("model", sa.String(80), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_ai_results_user_kind_created", "ai_analysis_results", ["user_id", "kind", "created_at"])

    op.create_table(
        "ai_suggestion_reviews",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("result_id", sa.String(36), sa.ForeignKey("ai_analysis_results.id", ondelete="CASCADE"), nullable=False),
        sa.Column("item_key", sa.String(120), nullable=False),
        sa.Column("status", sa.String(20), nullable=False, server_default="pending"),
        sa.Column("edited_value", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("result_id", "item_key", name="uq_ai_review_result_item"),
    )
    op.create_index("ix_ai_reviews_user", "ai_suggestion_reviews", ["user_id"])

    op.create_table(
        "learning_roadmaps",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("resume_id", sa.String(36), sa.ForeignKey("resumes.id", ondelete="SET NULL"), nullable=True),
        sa.Column("job_id", sa.String(36), sa.ForeignKey("jobs.id", ondelete="SET NULL"), nullable=True),
        sa.Column("analysis_id", sa.String(36), sa.ForeignKey("analyses.id", ondelete="SET NULL"), nullable=True),
        sa.Column("title", sa.String(200), nullable=False, server_default=""),
        sa.Column("priority_skills", JSON_TYPE, nullable=False, server_default="[]"),
        sa.Column("phases", JSON_TYPE, nullable=False, server_default="[]"),
        sa.Column("notice", sa.Text(), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_roadmaps_user_created", "learning_roadmaps", ["user_id", "created_at"])

    op.create_table(
        "learning_progress",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("roadmap_id", sa.String(36), sa.ForeignKey("learning_roadmaps.id", ondelete="CASCADE"), nullable=False),
        sa.Column("topic_key", sa.String(120), nullable=False),
        sa.Column("completed", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.UniqueConstraint("roadmap_id", "topic_key", name="uq_progress_roadmap_topic"),
    )
    op.create_index("ix_progress_user_roadmap", "learning_progress", ["user_id", "roadmap_id"])

    op.create_table(
        "interview_sessions",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("resume_id", sa.String(36), sa.ForeignKey("resumes.id", ondelete="SET NULL"), nullable=True),
        sa.Column("job_id", sa.String(36), sa.ForeignKey("jobs.id", ondelete="SET NULL"), nullable=True),
        sa.Column("role", sa.String(200), nullable=False, server_default=""),
        sa.Column("experience_level", sa.String(20), nullable=False, server_default="beginner"),
        sa.Column("difficulty", sa.String(20), nullable=False, server_default="medium"),
        sa.Column("questions", JSON_TYPE, nullable=False, server_default="[]"),
        sa.Column("notice", sa.Text(), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_interview_sessions_user_created", "interview_sessions", ["user_id", "created_at"])

    op.create_table(
        "interview_answers",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("session_id", sa.String(36), sa.ForeignKey("interview_sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("question_id", sa.String(120), nullable=False),
        sa.Column("question_text", sa.Text(), nullable=False, server_default=""),
        sa.Column("answer_text", sa.Text(), nullable=False, server_default=""),
        sa.Column("evaluation", JSON_TYPE, nullable=False, server_default="{}"),
        sa.Column("source", sa.String(20), nullable=False, server_default="gemini"),
        sa.Column("score", sa.Float(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_interview_answers_user_session", "interview_answers", ["user_id", "session_id"])


def downgrade() -> None:
    op.drop_index("ix_interview_answers_user_session", table_name="interview_answers")
    op.drop_table("interview_answers")
    op.drop_index("ix_interview_sessions_user_created", table_name="interview_sessions")
    op.drop_table("interview_sessions")
    op.drop_index("ix_progress_user_roadmap", table_name="learning_progress")
    op.drop_table("learning_progress")
    op.drop_index("ix_roadmaps_user_created", table_name="learning_roadmaps")
    op.drop_table("learning_roadmaps")
    op.drop_index("ix_ai_reviews_user", table_name="ai_suggestion_reviews")
    op.drop_table("ai_suggestion_reviews")
    op.drop_index("ix_ai_results_user_kind_created", table_name="ai_analysis_results")
    op.drop_table("ai_analysis_results")

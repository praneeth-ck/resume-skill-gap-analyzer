"""Build, persist and track AI-informed learning roadmaps.

Completing a topic records study progress only. It never marks a skill as acquired.
"""

from __future__ import annotations

import re
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import LearningProgress, LearningRoadmap, User
from app.nlp.skill_dictionary import category_for
from app.schemas.learning import (
    RoadmapOut,
    RoadmapPhase,
    RoadmapProgressOut,
    RoadmapTopic,
    ProgressOut,
)
from app.services import ai_recommendation_service


def _slug(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", (value or "").casefold()).strip("-")[:80] or "topic"


def _names(values: list) -> list[str]:
    names = []
    for item in values or []:
        name = item.get("name") if isinstance(item, dict) else item
        if isinstance(name, str) and name.strip():
            names.append(name.strip())
    return names


def _related_skills(analysis: dict) -> list[str]:
    missing = _names(analysis.get("missing_skills"))
    missing_categories = {category_for(name) for name in missing}
    found: list[str] = []
    for name in _names(analysis.get("additional_skills")) + _names(analysis.get("matching_skills")):
        if name.casefold() in {item.casefold() for item in missing}:
            continue
        if category_for(name) in missing_categories and name not in found:
            found.append(name)
    return found[:4]


def _priority_for(skill: str, analysis: dict) -> str:
    if skill.casefold() in {name.casefold() for name in analysis.get("missing_mandatory") or []}:
        return "mandatory"
    if skill.casefold() in {name.casefold() for name in analysis.get("missing_preferred") or []}:
        return "preferred"
    return "supplementary"


def _phases(recommendations, related: list[str], weeks: int, analysis: dict) -> list[RoadmapPhase]:
    phases: list[RoadmapPhase] = []
    used_keys: set[str] = set()
    week = 1

    def unique_key(base: str) -> str:
        key = _slug(base)
        candidate, suffix = key, 2
        while candidate in used_keys:
            candidate = f"{key}-{suffix}"
            suffix += 1
        used_keys.add(candidate)
        return candidate

    def add_topic(**kwargs) -> RoadmapTopic:
        topic = RoadmapTopic(**kwargs)
        topic.key = unique_key(topic.key)
        return topic

    ordered = sorted(
        recommendations,
        key=lambda rec: (
            {"mandatory": 0, "related": 1, "preferred": 2, "supplementary": 3}.get(
                _priority_for(rec.skill, analysis), 3
            ),
            rec.skill.casefold(),
        ),
    )

    for recommendation in ordered:
        priority = _priority_for(recommendation.skill, {})
        groups = [
            ("beginner", recommendation.beginner_topics),
            ("intermediate", recommendation.intermediate_topics),
            ("advanced", recommendation.advanced_topics),
        ]
        topics: list[RoadmapTopic] = []
        for level, items in groups:
            if not items or week > weeks:
                continue
            topics.append(
                add_topic(
                    key=f"{recommendation.skill}-{level}",
                    title=f"{recommendation.skill}: {level.title()} skills",
                    week=week,
                    topics=items[:6],
                    exercise=(
                        recommendation.exercises[0]
                        if recommendation.exercises
                        else f"Practice {recommendation.skill} with a small focused exercise."
                    ),
                    mini_project=(
                        recommendation.portfolio_projects[0]
                        if level == "advanced" and recommendation.portfolio_projects
                        else ""
                    ),
                    milestone=(
                        recommendation.milestones[0]
                        if recommendation.milestones
                        else f"Demonstrate {recommendation.skill} in a small piece of work."
                    ),
                    duration=recommendation.estimated_duration,
                    resources=recommendation.resources[:3],
                )
            )
            week += 1
        if topics:
            phases.append(
                RoadmapPhase(
                    phase=recommendation.skill,
                    focus=recommendation.why_it_matters,
                    priority=priority,  # type: ignore[arg-type]
                    topics=topics,
                )
            )

    for skill in related:
        if week > weeks:
            break
        phases.append(
            RoadmapPhase(
                phase=f"Deepen related skill: {skill}",
                focus="You have related experience that can be strengthened; this does not prove the missing skill.",
                priority="related",
                topics=[
                    add_topic(
                        key=f"{skill}-related",
                        title=f"{skill}: deeper understanding",
                        week=week,
                        topics=[
                            "Review the core concepts you already use",
                            "Study the boundaries between this skill and the required skill",
                            "Explain the difference in your own words",
                        ],
                        exercise=f"Complete a focused exercise that uses {skill}.",
                        milestone=f"Document how {skill} relates to, but differs from, the required skill.",
                    )
                ],
            )
        )
        week += 1

    final_project = next(
        (rec.portfolio_projects[0] for rec in recommendations if rec.portfolio_projects), ""
    )
    phases.append(
        RoadmapPhase(
            phase="Revision and portfolio",
            focus="Review your work and confirm your own proficiency before adding skills to a resume.",
            priority="supplementary",
            topics=[
                add_topic(
                    key="final-revision",
                    title="Revision, portfolio and self-check",
                    week=weeks,
                    topics=[
                        "Revisit each completed milestone without notes",
                        "Refine the portfolio project description",
                        "Identify concepts that still need practice",
                        "Confirm your actual proficiency separately from task completion",
                    ],
                    exercise="Re-explain your portfolio project to a peer and note open questions.",
                    mini_project=final_project,
                    milestone="All planned topics reviewed; any resume claim must be honestly demonstrable.",
                )
            ],
        )
    )
    return phases


def generate_roadmap(
    db: Session,
    user: User,
    resume,
    job,
    analysis: dict,
    experience_level: str,
    weeks: int,
    scope: str,
) -> LearningRoadmap:
    recommendations_result = ai_recommendation_service.build_recommendations(
        analysis, job, resume, experience_level, scope
    )
    recommendations = recommendations_result.recommendations[: max(1, weeks)]
    related = _related_skills(analysis)
    phases = _phases(recommendations, related, weeks, analysis)

    priority_skills = [
        {
            "skill": rec.skill,
            "priority": _priority_for(rec.skill, analysis),
            "reason": rec.why_it_matters,
        }
        for rec in recommendations
    ] + [{"skill": skill, "priority": "related", "reason": "Related experience to deepen."} for skill in related]

    roadmap = LearningRoadmap(
        user_id=user.id,
        resume_id=resume.id,
        job_id=job.id,
        analysis_id=analysis.get("id"),
        title=f"Learning roadmap: {job.title}",
        priority_skills=priority_skills,
        phases=[phase.model_dump(mode="json") for phase in phases],
        notice=recommendations_result.notice,
    )
    db.add(roadmap)
    db.flush()
    for phase in phases:
        for topic in phase.topics:
            db.add(
                LearningProgress(
                    user_id=user.id, roadmap_id=roadmap.id, topic_key=topic.key, completed=False
                )
            )
    db.commit()
    db.refresh(roadmap)
    return roadmap


def _progress_map(db: Session, roadmap_id: str) -> dict[str, LearningProgress]:
    rows = db.scalars(
        select(LearningProgress).where(LearningProgress.roadmap_id == roadmap_id)
    ).all()
    return {row.topic_key: row for row in rows}


def serialize_roadmap(roadmap: LearningRoadmap, db: Session) -> RoadmapOut:
    progress = _progress_map(db, roadmap.id)
    phases = [RoadmapPhase.model_validate(phase) for phase in roadmap.phases or []]
    for phase in phases:
        for topic in phase.topics:
            row = progress.get(topic.key)
            topic.completed = bool(row and row.completed)
            topic.completed_at = row.completed_at if row else None
    return RoadmapOut(
        id=roadmap.id,
        user_id=roadmap.user_id,
        resume_id=roadmap.resume_id,
        job_id=roadmap.job_id,
        title=roadmap.title,
        priority_skills=roadmap.priority_skills or [],
        phases=phases,
        notice=roadmap.notice or "",
        created_at=roadmap.created_at,
        updated_at=roadmap.updated_at,
    )


def latest_roadmap(db: Session, user: User) -> LearningRoadmap | None:
    return db.scalars(
        select(LearningRoadmap)
        .where(LearningRoadmap.user_id == user.id)
        .order_by(LearningRoadmap.created_at.desc())
        .limit(1)
    ).first()


def progress_for(db: Session, roadmap: LearningRoadmap) -> RoadmapProgressOut:
    rows = _progress_map(db, roadmap.id)
    known_keys = [
        topic["key"]
        for phase in roadmap.phases or []
        for topic in phase.get("topics", [])
    ]
    items = [
        ProgressOut(topic_key=key, completed=bool(rows[key].completed), completed_at=rows[key].completed_at)
        for key in known_keys
        if key in rows
    ]
    return RoadmapProgressOut(
        roadmap_id=roadmap.id,
        items=items,
        completed_count=sum(1 for item in items if item.completed),
        total_count=len(known_keys),
    )


def update_progress(
    db: Session, roadmap: LearningRoadmap, topic_key: str, completed: bool
) -> ProgressOut | None:
    known_keys = {
        topic["key"] for phase in roadmap.phases or [] for topic in phase.get("topics", [])
    }
    if topic_key not in known_keys:
        return None
    row = _progress_map(db, roadmap.id).get(topic_key)
    if not row:
        row = LearningProgress(
            user_id=roadmap.user_id, roadmap_id=roadmap.id, topic_key=topic_key, completed=False
        )
        db.add(row)
    row.completed = completed
    row.completed_at = datetime.now(timezone.utc) if completed else None
    db.commit()
    db.refresh(row)
    return ProgressOut(topic_key=row.topic_key, completed=row.completed, completed_at=row.completed_at)

from __future__ import annotations

import logging
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.job import Job, JobRequirement
from app.models.user import User
from app.schemas.ai import JobRequirementsAI
from app.schemas.job import (
    JobCreate,
    JobDetail,
    JobListResponse,
    JobSummary,
    JobUpdate,
    RequirementInput,
    RequirementOut,
    SkillsUpdateRequest,
)
from app.services import semantic_analysis_service
from app.utils.exceptions import AppError, NotFoundError

logger = logging.getLogger(__name__)


def get_job_model(db: Session, user: User, job_id: UUID) -> Job:
    job = db.scalar(
        select(Job)
        .options(selectinload(Job.requirements))
        .where(Job.id == job_id, Job.user_id == user.id)
    )
    if job is None:
        raise NotFoundError("Job not found.")
    return job


def _to_detail(job: Job) -> JobDetail:
    return JobDetail(
        id=job.id,
        title=job.title,
        company=job.company,
        description=job.description,
        created_at=job.created_at,
        updated_at=job.updated_at,
        requirements=[RequirementOut.model_validate(r) for r in job.requirements],
    )


def _to_summary(job: Job) -> JobSummary:
    return JobSummary(
        id=job.id,
        title=job.title,
        company=job.company,
        created_at=job.created_at,
        requirement_count=len(job.requirements),
        mandatory_count=sum(1 for r in job.requirements if r.classification == "mandatory"),
        preferred_count=sum(1 for r in job.requirements if r.classification == "preferred"),
    )


def _apply_requirements(job: Job, ai: JobRequirementsAI, *, edited: bool) -> None:
    for req in list(job.requirements):
        job.requirements.remove(req)
    for item in ai.requirements:
        job.requirements.append(
            JobRequirement(
                job_id=job.id,
                name=item.name,
                classification=item.classification,
                category=item.category,
                details=item.details,
                is_edited=edited,
            )
        )


async def create_job(db: Session, user: User, payload: JobCreate) -> JobDetail:
    job = Job(
        user_id=user.id,
        title=payload.title.strip(),
        company=(payload.company or "").strip() or None,
        description=payload.description,
    )
    db.add(job)
    db.flush()

    if payload.extract_requirements:
        try:
            ai = await semantic_analysis_service.extract_job_requirements(
                job.title, job.company, job.description
            )
            _apply_requirements(job, ai, edited=False)
        except AppError as exc:
            # The job is still saved, but no AI requirements are fabricated. The UI offers retry.
            logger.warning("Job requirement extraction did not complete: %s", exc.code)

    db.commit()
    db.refresh(job)
    return _to_detail(get_job_model(db, user, job.id))


async def extract_requirements(db: Session, user: User, job_id: UUID) -> JobDetail:
    job = get_job_model(db, user, job_id)
    ai = await semantic_analysis_service.extract_job_requirements(
        job.title, job.company, job.description
    )
    _apply_requirements(job, ai, edited=False)
    db.commit()
    db.refresh(job)
    return _to_detail(get_job_model(db, user, job.id))


def list_jobs(db: Session, user: User) -> JobListResponse:
    jobs = db.scalars(
        select(Job)
        .options(selectinload(Job.requirements))
        .where(Job.user_id == user.id)
        .order_by(Job.created_at.desc())
    ).all()
    return JobListResponse(items=[_to_summary(j) for j in jobs], total=len(jobs))


def get_job(db: Session, user: User, job_id: UUID) -> JobDetail:
    return _to_detail(get_job_model(db, user, job_id))


def update_job(db: Session, user: User, job_id: UUID, payload: JobUpdate) -> JobDetail:
    job = get_job_model(db, user, job_id)
    if payload.title is not None:
        job.title = payload.title.strip()
    if payload.company is not None:
        job.company = payload.company.strip() or None
    if payload.description is not None:
        job.description = payload.description
    db.commit()
    db.refresh(job)
    return _to_detail(job)


def replace_requirements(
    db: Session, user: User, job_id: UUID, payload: SkillsUpdateRequest
) -> JobDetail:
    job = get_job_model(db, user, job_id)
    for req in list(job.requirements):
        job.requirements.remove(req)
    for item in payload.requirements:
        job.requirements.append(
            JobRequirement(
                job_id=job.id,
                name=item.name.strip(),
                classification=item.classification,
                category=(item.category or "").strip()[:120] or None,
                details=(item.details or "").strip() or None,
                is_edited=True,
            )
        )
    db.commit()
    db.refresh(job)
    return _to_detail(get_job_model(db, user, job.id))


def delete_job(db: Session, user: User, job_id: UUID) -> None:
    job = get_job_model(db, user, job_id)
    db.delete(job)
    db.commit()

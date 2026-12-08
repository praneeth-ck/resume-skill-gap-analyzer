from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.schemas.job import (
    JobCreate,
    JobDetail,
    JobListResponse,
    JobUpdate,
    SkillsUpdateRequest,
)
from app.services import job_service
from app.utils.dependencies import get_current_user
from app.utils.rate_limit import ai_rate_limit

router = APIRouter(prefix="/jobs", tags=["Job descriptions"])


@router.post(
    "",
    response_model=JobDetail,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(ai_rate_limit)],
)
async def create_job(
    payload: JobCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await job_service.create_job(db, user, payload)


@router.get("", response_model=JobListResponse)
def list_jobs(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return job_service.list_jobs(db, user)


@router.get("/{job_id}", response_model=JobDetail)
def get_job(
    job_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return job_service.get_job(db, user, job_id)


@router.put("/{job_id}", response_model=JobDetail)
def update_job(
    job_id: UUID,
    payload: JobUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return job_service.update_job(db, user, job_id, payload)


@router.put("/{job_id}/skills", response_model=JobDetail)
def update_requirements(
    job_id: UUID,
    payload: SkillsUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return job_service.replace_requirements(db, user, job_id, payload)


@router.post(
    "/{job_id}/extract",
    response_model=JobDetail,
    dependencies=[Depends(ai_rate_limit)],
)
async def extract_requirements(
    job_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await job_service.extract_requirements(db, user, job_id)


@router.delete("/{job_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_job(
    job_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    job_service.delete_job(db, user, job_id)

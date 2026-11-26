"""Saved job descriptions and reviewed skill classifications."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Job, User
from app.nlp.matcher import canonicalize
from app.schemas.job import JobCreate, JobList, JobOut, JobSkillsUpdate
from app.services import skill_extractor
from app.utils.dependencies import get_current_user

router = APIRouter(prefix="/api/jobs", tags=["jobs"])


def _get_owned_job(db: Session, user: User, job_id: str) -> Job:
    job = db.get(Job, job_id)
    if not job or job.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found")
    return job


@router.post("", response_model=JobOut, status_code=status.HTTP_201_CREATED)
def create_job(
    payload: JobCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> Job:
    detected = skill_extractor.extract_skills(payload.description)
    names = skill_extractor.skill_names(detected)
    job = Job(
        user_id=user.id,
        title=payload.title.strip(),
        company=(payload.company or "").strip() or None,
        description=payload.description.strip(),
        extracted_skills=names,
        mandatory_skills=[],
        preferred_skills=[],
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    return job


@router.get("", response_model=JobList)
def list_jobs(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> JobList:
    total = len(db.scalars(select(Job).where(Job.user_id == user.id)).all())
    items = db.scalars(
        select(Job)
        .where(Job.user_id == user.id)
        .order_by(Job.created_at.desc())
        .offset(skip)
        .limit(limit)
    ).all()
    return JobList(items=items, total=total)


@router.get("/{job_id}", response_model=JobOut)
def get_job(
    job_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> Job:
    return _get_owned_job(db, user, job_id)


@router.put("/{job_id}/skills", response_model=JobOut)
def update_job_skills(
    job_id: str,
    payload: JobSkillsUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Job:
    job = _get_owned_job(db, user, job_id)
    normalized = skill_extractor.normalize_skill_names(
        payload.extracted_skills + payload.mandatory_skills + payload.preferred_skills
    )
    known = {item["name"] for item in normalized}
    submitted = payload.extracted_skills + payload.mandatory_skills + payload.preferred_skills
    # Preserve manually added skills that are outside the curated dictionary.
    resolved = {
        name.strip(): (canonicalize(name.strip()) or name.strip())
        for name in submitted
        if name.strip()
    }
    valid = known | set(resolved.values())

    def classify(names: list[str]) -> list[str]:
        result = set()
        for name in names:
            target = resolved.get(name.strip(), canonicalize(name.strip()))
            if target and target in valid:
                result.add(target)
        return sorted(result)

    mandatory = classify(payload.mandatory_skills)
    preferred = classify(payload.preferred_skills)
    job.extracted_skills = sorted(valid)
    job.mandatory_skills = mandatory
    job.preferred_skills = preferred
    db.commit()
    db.refresh(job)
    return job


@router.delete("/{job_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_job(
    job_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> None:
    job = _get_owned_job(db, user, job_id)
    db.delete(job)
    db.commit()

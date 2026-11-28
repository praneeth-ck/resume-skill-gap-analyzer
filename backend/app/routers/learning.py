"""Learning roadmap generation, retrieval and progress tracking."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Analysis, LearningRoadmap, User
from app.schemas.analysis import AnalysisOut
from app.schemas.learning import (
    ProgressOut,
    ProgressUpdateIn,
    RoadmapCreate,
    RoadmapListOut,
    RoadmapOut,
    RoadmapProgressOut,
)
from app.services import analysis_service, learning_roadmap_service
from app.utils.dependencies import (
    get_current_user,
    get_owned_analysis,
    get_owned_job,
    get_owned_resume,
)

router = APIRouter(prefix="/api/learning", tags=["learning"])


def _get_owned_roadmap(db: Session, user: User, roadmap_id: str) -> LearningRoadmap:
    roadmap = db.get(LearningRoadmap, roadmap_id)
    if not roadmap or roadmap.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Roadmap not found")
    return roadmap


def _analysis_data(db: Session, user: User, resume, job, analysis_id: str | None) -> dict:
    if analysis_id:
        analysis = get_owned_analysis(analysis_id, db, user)
        return AnalysisOut.model_validate(analysis).model_dump(mode="json")
    analysis = db.scalars(
        select(Analysis)
        .where(Analysis.user_id == user.id, Analysis.job_id == job.id)
        .order_by(Analysis.created_at.desc())
        .limit(1)
    ).first()
    if analysis:
        return AnalysisOut.model_validate(analysis).model_dump(mode="json")
    # Build in memory only; stored scores are never recalculated or overwritten.
    data = analysis_service.build_analysis(resume, job)
    data["id"] = ""
    return data


@router.post("/roadmap/generate", response_model=RoadmapOut, status_code=status.HTTP_201_CREATED)
def generate_roadmap(
    payload: RoadmapCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> RoadmapOut:
    resume = get_owned_resume(payload.resume_id, db, user)
    job = get_owned_job(payload.job_id, db, user)
    data = _analysis_data(db, user, resume, job, payload.analysis_id)
    roadmap = learning_roadmap_service.generate_roadmap(
        db,
        user,
        resume,
        job,
        data,
        payload.experience_level,
        payload.weeks,
        user.id,
    )
    return learning_roadmap_service.serialize_roadmap(roadmap, db)


@router.get("/roadmap", response_model=RoadmapOut)
def latest_roadmap(
    db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> RoadmapOut:
    roadmap = learning_roadmap_service.latest_roadmap(db, user)
    if not roadmap:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No roadmap found")
    return learning_roadmap_service.serialize_roadmap(roadmap, db)


@router.get("/roadmaps", response_model=RoadmapListOut)
def list_roadmaps(
    db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> RoadmapListOut:
    items = db.scalars(
        select(LearningRoadmap)
        .where(LearningRoadmap.user_id == user.id)
        .order_by(LearningRoadmap.created_at.desc())
        .limit(50)
    ).all()
    return RoadmapListOut(
        items=[learning_roadmap_service.serialize_roadmap(item, db) for item in items],
        total=len(items),
    )


@router.get("/roadmap/{roadmap_id}", response_model=RoadmapOut)
def get_roadmap(
    roadmap_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> RoadmapOut:
    return learning_roadmap_service.serialize_roadmap(
        _get_owned_roadmap(db, user, roadmap_id), db
    )


@router.get("/roadmap/{roadmap_id}/progress", response_model=RoadmapProgressOut)
def get_progress(
    roadmap_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> RoadmapProgressOut:
    return learning_roadmap_service.progress_for(db, _get_owned_roadmap(db, user, roadmap_id))


@router.put("/roadmap/{roadmap_id}/progress", response_model=ProgressOut)
def update_progress(
    roadmap_id: str,
    payload: ProgressUpdateIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ProgressOut:
    roadmap = _get_owned_roadmap(db, user, roadmap_id)
    updated = learning_roadmap_service.update_progress(db, roadmap, payload.topic_key, payload.completed)
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Roadmap topic not found")
    return updated

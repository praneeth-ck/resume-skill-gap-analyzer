from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.schemas.learning import (
    ProgressUpdateRequest,
    ProgressUpdateResponse,
    RoadmapGenerateRequest,
    RoadmapListResponse,
    RoadmapOut,
    RoadmapProgressOut,
    RoadmapSummaryOut,
)
from app.services import roadmap_service
from app.utils.dependencies import get_current_user
from app.utils.rate_limit import ai_rate_limit

router = APIRouter(prefix="/learning", tags=["Learning roadmaps"])


@router.post(
    "/roadmap/generate",
    response_model=RoadmapOut,
    dependencies=[Depends(ai_rate_limit)],
)
async def generate_roadmap(
    payload: RoadmapGenerateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await roadmap_service.generate_roadmap(db, user, payload)


@router.get("/roadmap", response_model=RoadmapOut)
def current_roadmap(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return roadmap_service.current_roadmap(db, user)


@router.get("/roadmaps", response_model=RoadmapListResponse)
def list_roadmaps(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return roadmap_service.list_roadmaps(db, user)


@router.get("/roadmap/{roadmap_id}", response_model=RoadmapOut)
def get_roadmap(
    roadmap_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return roadmap_service.get_roadmap(db, user, roadmap_id)


@router.get("/roadmap/{roadmap_id}/progress", response_model=RoadmapProgressOut)
def get_progress(
    roadmap_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return roadmap_service.get_progress(db, user, roadmap_id)


@router.put("/roadmap/{roadmap_id}/progress", response_model=ProgressUpdateResponse)
def update_progress(
    roadmap_id: UUID,
    payload: ProgressUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return roadmap_service.update_progress(db, user, roadmap_id, payload)

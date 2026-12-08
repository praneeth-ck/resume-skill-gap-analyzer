from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.schemas.analysis import (
    AnalysisComparison,
    AnalysisDetailOut,
    AnalysisListResponse,
    AnalysisRequest,
    DashboardOut,
)
from app.services import analysis_service
from app.utils.dependencies import get_current_user
from app.utils.rate_limit import ai_rate_limit

router = APIRouter(prefix="/analyses", tags=["Analyses"])


@router.post(
    "",
    response_model=AnalysisDetailOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(ai_rate_limit)],
)
async def create_analysis(
    payload: AnalysisRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await analysis_service.create_analysis(db, user, payload)


@router.get("", response_model=AnalysisListResponse)
def list_analyses(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return analysis_service.list_analyses(db, user)


@router.get("/dashboard", response_model=DashboardOut)
def dashboard(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return analysis_service.dashboard(db, user)


@router.get("/compare/{first_id}/{second_id}", response_model=AnalysisComparison)
def compare(
    first_id: UUID,
    second_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return analysis_service.compare_analyses(db, user, first_id, second_id)


@router.get("/{analysis_id}", response_model=AnalysisDetailOut)
def get_analysis(
    analysis_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return analysis_service.get_analysis(db, user, analysis_id)


@router.delete("/{analysis_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_analysis(
    analysis_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    analysis_service.delete_analysis(db, user, analysis_id)

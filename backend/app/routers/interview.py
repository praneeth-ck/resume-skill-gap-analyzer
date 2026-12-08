from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.schemas.interview import (
    InterviewEvaluateRequest,
    InterviewEvaluationResponse,
    InterviewGenerateRequest,
    InterviewHistoryResponse,
    InterviewSessionOut,
)
from app.services import interview_service
from app.utils.dependencies import get_current_user
from app.utils.rate_limit import ai_rate_limit

router = APIRouter(prefix="/interview", tags=["Interview practice"])


@router.post(
    "/generate",
    response_model=InterviewSessionOut,
    dependencies=[Depends(ai_rate_limit)],
)
async def generate(
    payload: InterviewGenerateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await interview_service.generate_session(db, user, payload)


@router.get("/history", response_model=InterviewHistoryResponse)
def history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return interview_service.get_history(db, user)


@router.get("/sessions/{session_id}", response_model=InterviewSessionOut)
def get_session(
    session_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return interview_service.get_session(db, user, session_id)


@router.post(
    "/{session_id}/evaluate",
    response_model=InterviewEvaluationResponse,
    dependencies=[Depends(ai_rate_limit)],
)
async def evaluate(
    session_id: UUID,
    payload: InterviewEvaluateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await interview_service.evaluate_answers(db, user, session_id, payload)

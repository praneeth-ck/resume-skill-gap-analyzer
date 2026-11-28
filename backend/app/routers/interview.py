"""Practice interview generation, answer evaluation and session history."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import InterviewSession, User
from app.schemas.interview import (
    EvaluateAnswerIn,
    EvaluationOut,
    GenerateQuestionsIn,
    InterviewHistoryOut,
    InterviewQuestionOut,
    InterviewSessionOut,
)
from app.services import interview_service
from app.utils.dependencies import get_current_user, get_owned_job, get_owned_resume

router = APIRouter(prefix="/api/interview", tags=["interview"])


def _get_owned_session(db: Session, user: User, session_id: str) -> InterviewSession:
    session = db.get(InterviewSession, session_id)
    if not session or session.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Interview session not found")
    return session


@router.post("/generate", response_model=InterviewSessionOut, status_code=status.HTTP_201_CREATED)
def generate_questions(
    payload: GenerateQuestionsIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> InterviewSessionOut:
    resume = get_owned_resume(payload.resume_id, db, user)
    job = get_owned_job(payload.job_id, db, user)
    session = interview_service.generate_session(db, user, resume, job, payload, user.id)
    return interview_service.serialize_session(session)


@router.get("/history", response_model=InterviewHistoryOut)
def history(
    db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> InterviewHistoryOut:
    return interview_service.history(db, user)


@router.get("/sessions/{session_id}", response_model=InterviewSessionOut)
def get_session(
    session_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> InterviewSessionOut:
    return interview_service.serialize_session(_get_owned_session(db, user, session_id))


@router.post("/{session_id}/evaluate", response_model=EvaluationOut, status_code=status.HTTP_201_CREATED)
def evaluate_answer(
    session_id: str,
    payload: EvaluateAnswerIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> EvaluationOut:
    session = _get_owned_session(db, user, session_id)
    question = next(
        (
            InterviewQuestionOut.model_validate(item)
            for item in session.questions or []
            if item.get("id") == payload.question_id
        ),
        None,
    )
    if not question:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found in this session")
    return interview_service.evaluate_answer(
        db, user, session, question, payload.answer.strip(), user.id
    )

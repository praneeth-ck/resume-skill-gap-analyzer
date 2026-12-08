from __future__ import annotations

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.ai_result import AIResult, AISuggestionReview
from app.models.user import User
from app.schemas.ai import AIResultListResponse, AIResultOut, AISuggestionReviewOut, SuggestionReviewRequest
from app.utils.exceptions import AppError, NotFoundError


def _review_out(review: AISuggestionReview) -> AISuggestionReviewOut:
    return AISuggestionReviewOut(
        id=review.id,
        item_key=review.item_key,
        status=review.status,
        edited_text=review.edited_text,
    )


def serialize_result(result: AIResult) -> AIResultOut:
    return AIResultOut(
        id=result.id,
        result_type=result.result_type,
        title=result.title,
        payload=result.payload,
        model_name=result.model_name,
        analysis_id=result.analysis_id,
        resume_id=result.resume_id,
        job_id=result.job_id,
        created_at=result.created_at,
        reviews=[_review_out(r) for r in sorted(result.reviews, key=lambda r: r.item_key)],
    )


def create_result(
    db: Session,
    user: User,
    *,
    result_type: str,
    title: str,
    payload: dict,
    model_name: str,
    analysis_id: UUID | None = None,
    resume_id: UUID | None = None,
    job_id: UUID | None = None,
) -> AIResultOut:
    result = AIResult(
        user_id=user.id,
        result_type=result_type,
        title=title[:300],
        payload=payload,
        model_name=model_name,
        analysis_id=analysis_id,
        resume_id=resume_id,
        job_id=job_id,
    )
    db.add(result)
    db.commit()
    db.refresh(result)
    return serialize_result(result)


def get_result_model(db: Session, user: User, result_id: UUID) -> AIResult:
    result = db.scalar(
        select(AIResult)
        .options(selectinload(AIResult.reviews))
        .where(AIResult.id == result_id, AIResult.user_id == user.id)
    )
    if result is None:
        raise NotFoundError("AI result not found.")
    return result


def get_result(db: Session, user: User, result_id: UUID) -> AIResultOut:
    return serialize_result(get_result_model(db, user, result_id))


def list_results(db: Session, user: User, result_type: str | None = None) -> AIResultListResponse:
    query = (
        select(AIResult)
        .options(selectinload(AIResult.reviews))
        .where(AIResult.user_id == user.id)
        .order_by(AIResult.created_at.desc())
    )
    if result_type:
        query = query.where(AIResult.result_type == result_type)
    results = db.scalars(query).all()
    return AIResultListResponse(
        items=[serialize_result(r) for r in results],
        total=len(results),
    )


def review_suggestion(
    db: Session,
    user: User,
    result_id: UUID,
    item_key: str,
    payload: SuggestionReviewRequest,
) -> AISuggestionReviewOut:
    result = get_result_model(db, user, result_id)
    if result.result_type != "resume_improvements":
        raise AppError("Suggestion reviews are only available for resume improvement results.")
    items = (result.payload or {}).get("suggestions") or []
    if not any(item.get("item_key") == item_key for item in items if isinstance(item, dict)):
        raise NotFoundError("Suggestion not found in this AI result.")
    if payload.status == "edited" and not (payload.edited_text or "").strip():
        raise AppError("Edited suggestions require edited_text.")

    review = db.scalar(
        select(AISuggestionReview).where(
            AISuggestionReview.ai_result_id == result.id,
            AISuggestionReview.item_key == item_key,
        )
    )
    if review is None:
        review = AISuggestionReview(
            ai_result_id=result.id,
            item_key=item_key,
            status=payload.status,
            edited_text=payload.edited_text,
        )
        db.add(review)
    else:
        review.status = payload.status
        review.edited_text = payload.edited_text
    db.commit()
    db.refresh(review)
    return _review_out(review)

"""AI semantic analysis, gap explanations, recommendations and resume suggestions."""

from types import SimpleNamespace

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import AIAnalysisResult, AISuggestionReview, Job, Resume, User
from app.schemas.analysis import AnalysisOut
from app.schemas.ai_analysis import (
    AIResultOut,
    AnalysisIdRequest,
    ImprovementRequest,
    RecommendationRequest,
    ResumeRequest,
    SemanticRequest,
    SuggestionReviewIn,
    SuggestionReviewOut,
)
from app.services import (
    ai_explanation_service,
    ai_recommendation_service,
    gemini_service,
    resume_improvement_service,
    semantic_skill_service,
)
from app.utils.dependencies import (
    get_current_user,
    get_owned_analysis,
    get_owned_job,
    get_owned_resume,
)

router = APIRouter(prefix="/api/ai", tags=["ai analysis"])


def _store(
    db: Session, user: User, kind: str, content: BaseModel, analysis_id: str | None = None
) -> AIAnalysisResult:
    result = AIAnalysisResult(
        user_id=user.id,
        analysis_id=analysis_id,
        kind=kind,
        content=content.model_dump(mode="json"),
        model=settings.GEMINI_MODEL if getattr(content, "source", "") == "gemini" else "fallback",
    )
    db.add(result)
    db.commit()
    db.refresh(result)
    return result


def _out(db: Session, result: AIAnalysisResult) -> AIResultOut:
    reviews = db.scalars(
        select(AISuggestionReview)
        .where(AISuggestionReview.result_id == result.id)
        .order_by(AISuggestionReview.created_at)
    ).all()
    return AIResultOut(
        id=result.id,
        user_id=result.user_id,
        analysis_id=result.analysis_id,
        kind=result.kind,
        content=result.content,
        model=result.model,
        created_at=result.created_at,
        reviews=[SuggestionReviewOut.model_validate(item) for item in reviews],
    )


def _get_owned_result(db: Session, user: User, result_id: str) -> AIAnalysisResult:
    result = db.get(AIAnalysisResult, result_id)
    if not result or result.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="AI result not found")
    return result


def _source_for_analysis(db: Session, user: User, analysis) -> tuple:
    resume = db.get(Resume, analysis.resume_id) if analysis.resume_id else None
    job = db.get(Job, analysis.job_id) if analysis.job_id else None
    if resume and resume.user_id != user.id:
        resume = None
    if job and job.user_id != user.id:
        job = None
    resume = resume or SimpleNamespace(extracted_text="", detected_skills=[], id="")
    job = job or SimpleNamespace(
        description="",
        extracted_skills=[],
        mandatory_skills=[],
        preferred_skills=[],
        title=analysis.job_title,
        id="",
    )
    return resume, job


@router.get("/status")
def ai_status() -> dict:
    """Public capability status; never includes the API key."""
    return gemini_service.status()


@router.post("/semantic-analysis", response_model=AIResultOut, status_code=status.HTTP_201_CREATED)
def semantic_analysis(
    payload: SemanticRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> AIResultOut:
    resume = get_owned_resume(payload.resume_id, db, user)
    job = get_owned_job(payload.job_id, db, user)
    content = semantic_skill_service.analyze(resume, job, user.id)
    return _out(db, _store(db, user, "semantic", content, payload.analysis_id))


@router.post("/explanations", response_model=AIResultOut, status_code=status.HTTP_201_CREATED)
def explanations(
    payload: AnalysisIdRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> AIResultOut:
    analysis = get_owned_analysis(payload.analysis_id, db, user)
    resume, job = _source_for_analysis(db, user, analysis)
    data = AnalysisOut.model_validate(analysis).model_dump(mode="json")
    content = ai_explanation_service.build_explanation(data, resume, job, user.id)
    return _out(db, _store(db, user, "explanations", content, analysis.id))


@router.post("/recommendations", response_model=AIResultOut, status_code=status.HTTP_201_CREATED)
def recommendations(
    payload: RecommendationRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> AIResultOut:
    analysis = get_owned_analysis(payload.analysis_id, db, user)
    resume, job = _source_for_analysis(db, user, analysis)
    if payload.job_role:
        job = SimpleNamespace(
            description=getattr(job, "description", ""),
            extracted_skills=getattr(job, "extracted_skills", []),
            mandatory_skills=getattr(job, "mandatory_skills", []),
            preferred_skills=getattr(job, "preferred_skills", []),
            title=payload.job_role,
            id=getattr(job, "id", ""),
        )
    data = AnalysisOut.model_validate(analysis).model_dump(mode="json")
    content = ai_recommendation_service.build_recommendations(
        data, job, resume, payload.experience_level, user.id
    )
    return _out(db, _store(db, user, "recommendations", content, analysis.id))


@router.post("/resume-improvements", response_model=AIResultOut, status_code=status.HTTP_201_CREATED)
def resume_improvements(
    payload: ImprovementRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> AIResultOut:
    resume = get_owned_resume(payload.resume_id, db, user)
    if payload.job_id:
        job = get_owned_job(payload.job_id, db, user)
    else:
        job = SimpleNamespace(description="", title="")
    content = resume_improvement_service.generate_improvements(resume, job, user.id)
    return _out(db, _store(db, user, "improvements", content))


@router.post("/resume-section-analysis", response_model=AIResultOut, status_code=status.HTTP_201_CREATED)
def resume_section_analysis(
    payload: ResumeRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> AIResultOut:
    resume = get_owned_resume(payload.resume_id, db, user)
    content = resume_improvement_service.analyze_sections(resume, user.id)
    return _out(db, _store(db, user, "section_analysis", content))


@router.get("/results", response_model=list[AIResultOut])
def list_results(
    kind: str | None = Query(default=None),
    analysis_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[AIResultOut]:
    query = select(AIAnalysisResult).where(AIAnalysisResult.user_id == user.id)
    if kind:
        query = query.where(AIAnalysisResult.kind == kind)
    if analysis_id:
        query = query.where(AIAnalysisResult.analysis_id == analysis_id)
    results = db.scalars(query.order_by(AIAnalysisResult.created_at.desc()).limit(50)).all()
    return [_out(db, item) for item in results]


@router.get("/results/{result_id}", response_model=AIResultOut)
def get_result(
    result_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> AIResultOut:
    return _out(db, _get_owned_result(db, user, result_id))


@router.put("/results/{result_id}/suggestions/{item_key}/review", response_model=SuggestionReviewOut)
def review_suggestion(
    result_id: str,
    item_key: str,
    payload: SuggestionReviewIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> SuggestionReviewOut:
    result = _get_owned_result(db, user, result_id)
    review = db.scalar(
        select(AISuggestionReview).where(
            AISuggestionReview.result_id == result.id, AISuggestionReview.item_key == item_key
        )
    )
    if not review:
        review = AISuggestionReview(
            user_id=user.id, result_id=result.id, item_key=item_key, status=payload.status
        )
        db.add(review)
    review.status = payload.status
    review.edited_value = payload.edited_value
    db.commit()
    db.refresh(review)
    return SuggestionReviewOut.model_validate(review)

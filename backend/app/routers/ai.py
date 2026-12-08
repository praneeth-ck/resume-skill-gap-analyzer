from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.schemas.ai import (
    AIResultListResponse,
    AIResultOut,
    AIStatusOut,
    AnalysisAIRequest,
    ResumeAIRequest,
    ResumeSectionRequest,
    SemanticAnalysisRequest,
    SemanticAnalysisResponse,
    SuggestionReviewRequest,
)
from app.services import (
    ai_result_service,
    analysis_service,
    explanation_service,
    job_service,
    recommendation_service,
    resume_improvement_service,
    resume_service,
    section_analysis_service,
    semantic_analysis_service,
)
from app.services.gemini_service import gemini_service
from app.utils.dependencies import get_current_user
from app.utils.exceptions import AppError
from app.utils.rate_limit import ai_rate_limit

router = APIRouter(prefix="/ai", tags=["Gemini AI"])


@router.get("/status", response_model=AIStatusOut)
def ai_status():
    return AIStatusOut(**gemini_service.status())


@router.post(
    "/semantic-analysis",
    response_model=SemanticAnalysisResponse,
    dependencies=[Depends(ai_rate_limit)],
)
async def semantic_analysis(
    payload: SemanticAnalysisRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    resume = resume_service.get_resume_model(db, user, payload.resume_id)
    job = job_service.get_job_model(db, user, payload.job_id)
    eligible = [r for r in job.requirements if r.classification in ("mandatory", "preferred")]
    if not eligible:
        raise AppError(
            "This job has no mandatory or preferred requirements yet. Extract and review job requirements first."
        )
    result = await semantic_analysis_service.compare_resume_to_job(
        resume.extracted_text, job, list(job.requirements)
    )
    return SemanticAnalysisResponse(**result.model_dump())


@router.post(
    "/explanations",
    response_model=AIResultOut,
    dependencies=[Depends(ai_rate_limit)],
)
async def explanations(
    payload: AnalysisAIRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await explanation_service.generate_explanations(db, user, payload.analysis_id)


@router.post(
    "/recommendations",
    response_model=AIResultOut,
    dependencies=[Depends(ai_rate_limit)],
)
async def recommendations(
    payload: AnalysisAIRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await recommendation_service.generate_recommendations(db, user, payload.analysis_id)


@router.post(
    "/resume-improvements",
    response_model=AIResultOut,
    dependencies=[Depends(ai_rate_limit)],
)
async def resume_improvements(
    payload: ResumeAIRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await resume_improvement_service.generate_improvements(
        db, user, payload.resume_id, payload.analysis_id
    )


@router.post(
    "/resume-section-analysis",
    response_model=AIResultOut,
    dependencies=[Depends(ai_rate_limit)],
)
async def resume_section_analysis(
    payload: ResumeSectionRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await section_analysis_service.analyze_sections(db, user, payload.resume_id)


@router.get("/results", response_model=AIResultListResponse)
def list_results(
    result_type: str | None = Query(default=None, max_length=50),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return ai_result_service.list_results(db, user, result_type)


@router.get("/results/{result_id}", response_model=AIResultOut)
def get_result(
    result_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return ai_result_service.get_result(db, user, result_id)


@router.put(
    "/results/{result_id}/suggestions/{item_key}/review",
    response_model=AIResultOut,
)
def review_suggestion(
    result_id: UUID,
    item_key: str,
    payload: SuggestionReviewRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ai_result_service.review_suggestion(db, user, result_id, item_key, payload)
    return ai_result_service.get_result(db, user, result_id)

"""Analysis creation, history, dashboard, comparison and deletion."""

from collections import defaultdict

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Analysis, Job, Resume, User
from app.schemas.analysis import (
    AnalysisCreate,
    AnalysisList,
    AnalysisOut,
    ComparisonOut,
    DashboardOut,
)
from app.services import analysis_service
from app.utils.dependencies import get_current_user

router = APIRouter(prefix="/api/analyses", tags=["analyses"])


def _get_owned_analysis(db: Session, user: User, analysis_id: str) -> Analysis:
    analysis = db.get(Analysis, analysis_id)
    if not analysis or analysis.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis not found")
    return analysis


@router.post("", response_model=AnalysisOut, status_code=status.HTTP_201_CREATED)
def create_analysis(
    payload: AnalysisCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Analysis:
    resume = db.get(Resume, payload.resume_id)
    job = db.get(Job, payload.job_id)
    if not resume or resume.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume not found")
    if not job or job.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found")

    result = analysis_service.build_analysis(resume, job)
    analysis = Analysis(user_id=user.id, **result)
    db.add(analysis)
    db.commit()
    db.refresh(analysis)
    return analysis


@router.get("/dashboard", response_model=DashboardOut)
def dashboard(
    db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> DashboardOut:
    total_resumes = db.scalar(
        select(func.count()).select_from(Resume).where(Resume.user_id == user.id)
    ) or 0
    total_jobs = db.scalar(
        select(func.count()).select_from(Job).where(Job.user_id == user.id)
    ) or 0
    analyses = db.scalars(
        select(Analysis)
        .where(Analysis.user_id == user.id)
        .order_by(Analysis.created_at.desc())
    ).all()
    total_analyses = len(analyses)
    average = (
        round(sum(item.overall_score for item in analyses) / total_analyses, 2)
        if total_analyses
        else 0.0
    )

    trend = [
        {
            "id": item.id,
            "label": item.job_title or "Analysis",
            "date": item.created_at.isoformat() if item.created_at else None,
            "score": item.overall_score,
            "skill_coverage": item.skill_coverage,
            "weighted_coverage": item.weighted_coverage,
            "text_similarity": item.text_similarity,
        }
        for item in reversed(analyses[:10])
    ]

    category_totals: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    for analysis in analyses:
        for entry in analysis.category_coverage or []:
            category = entry.get("category")
            if not category:
                continue
            category_totals[category][0] += int(entry.get("matched", 0))
            category_totals[category][1] += int(entry.get("total", 0))
    category_averages = [
        {
            "category": category,
            "matched": matched,
            "total": total,
            "percentage": round(matched / total * 100, 2) if total else 0.0,
        }
        for category, (matched, total) in sorted(category_totals.items())
    ]

    latest = analyses[0] if analyses else None
    latest_skill_groups = {
        "matching": [skill["name"] for skill in (latest.matching_skills or []) if isinstance(skill, dict)] if latest else [],
        "missing": [skill["name"] for skill in (latest.missing_skills or []) if isinstance(skill, dict)] if latest else [],
        "additional": [skill["name"] for skill in (latest.additional_skills or []) if isinstance(skill, dict)] if latest else [],
    }

    return DashboardOut(
        total_resumes=total_resumes,
        total_jobs=total_jobs,
        total_analyses=total_analyses,
        average_score=average,
        recent_analyses=[AnalysisOut.model_validate(item) for item in analyses[:5]],
        coverage_trend=trend,
        category_averages=category_averages,
        latest_skill_groups=latest_skill_groups,
    )


@router.get("/compare/{first_id}/{second_id}", response_model=ComparisonOut)
def compare_analyses(
    first_id: str,
    second_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ComparisonOut:
    first = _get_owned_analysis(db, user, first_id)
    second = _get_owned_analysis(db, user, second_id)
    fields = (
        "overall_score",
        "skill_coverage",
        "weighted_coverage",
        "mandatory_coverage",
        "preferred_coverage",
        "text_similarity",
    )
    deltas = {
        field: round(
            float(getattr(second, field) or 0) - float(getattr(first, field) or 0), 2
        )
        for field in fields
    }
    return ComparisonOut(
        first=AnalysisOut.model_validate(first),
        second=AnalysisOut.model_validate(second),
        deltas=deltas,
    )


@router.get("", response_model=AnalysisList)
def list_analyses(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> AnalysisList:
    total = db.scalar(
        select(func.count()).select_from(Analysis).where(Analysis.user_id == user.id)
    ) or 0
    items = db.scalars(
        select(Analysis)
        .where(Analysis.user_id == user.id)
        .order_by(Analysis.created_at.desc())
        .offset(skip)
        .limit(limit)
    ).all()
    return AnalysisList(items=[AnalysisOut.model_validate(item) for item in items], total=total)


@router.get("/{analysis_id}", response_model=AnalysisOut)
def get_analysis(
    analysis_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> AnalysisOut:
    return AnalysisOut.model_validate(_get_owned_analysis(db, user, analysis_id))


@router.delete("/{analysis_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_analysis(
    analysis_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> None:
    analysis = _get_owned_analysis(db, user, analysis_id)
    db.delete(analysis)
    db.commit()

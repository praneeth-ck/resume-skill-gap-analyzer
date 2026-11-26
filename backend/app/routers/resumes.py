"""Resume upload, listing, retrieval and deletion."""

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import Resume, User
from app.schemas.resume import ResumeList, ResumeOut
from app.services import resume_service
from app.utils.dependencies import get_current_user, get_owned_resume

router = APIRouter(prefix="/api/resumes", tags=["resumes"])


@router.post("/upload", response_model=ResumeOut, status_code=status.HTTP_201_CREATED)
async def upload_resume(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Resume:
    content = await file.read()
    if len(content) > settings.MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="File is too large.")
    return resume_service.store_resume(db, user, file.filename or "", content)


@router.get("", response_model=ResumeList)
def list_resumes(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ResumeList:
    total = len(db.scalars(select(Resume).where(Resume.user_id == user.id)).all())
    items = db.scalars(
        select(Resume)
        .where(Resume.user_id == user.id)
        .order_by(Resume.created_at.desc())
        .offset(skip)
        .limit(limit)
    ).all()
    return ResumeList(items=items, total=total)


@router.get("/{resume_id}", response_model=ResumeOut)
def get_resume(resume: Resume = Depends(get_owned_resume)) -> Resume:
    return resume


@router.delete("/{resume_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_resume(
    resume: Resume = Depends(get_owned_resume), db: Session = Depends(get_db)
) -> None:
    resume_service.delete_resume(db, resume)

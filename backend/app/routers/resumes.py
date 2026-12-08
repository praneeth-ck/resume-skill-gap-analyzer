from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, UploadFile, status
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models.user import User
from app.schemas.resume import ResumeDetail, ResumeListResponse
from app.services import resume_service
from app.utils.dependencies import get_current_user
from app.utils.exceptions import DocumentValidationError

router = APIRouter(prefix="/resumes", tags=["Resumes"])


@router.post("/upload", response_model=ResumeDetail, status_code=status.HTTP_201_CREATED)
async def upload_resume(
    file: UploadFile = File(...),
    make_selected: bool = Form(True),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    content = await file.read(settings.max_upload_bytes + 1)
    await file.close()
    if len(content) > settings.max_upload_bytes:
        limit_mb = settings.max_upload_bytes // (1024 * 1024)
        raise DocumentValidationError(f"File is too large. The maximum allowed size is {limit_mb} MB.")
    return resume_service.create_resume(
        db,
        user,
        original_filename=file.filename or "resume",
        content=content,
        make_selected=make_selected,
    )


@router.get("", response_model=ResumeListResponse)
def list_resumes(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return resume_service.list_resumes(db, user)


@router.get("/{resume_id}", response_model=ResumeDetail)
def get_resume(
    resume_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return resume_service.get_resume(db, user, resume_id)


@router.put("/{resume_id}/select", response_model=ResumeDetail)
def select_resume(
    resume_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return resume_service.select_resume(db, user, resume_id)


@router.delete("/{resume_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_resume(
    resume_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    resume_service.delete_resume(db, user, resume_id)

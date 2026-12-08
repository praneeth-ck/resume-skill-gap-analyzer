from __future__ import annotations

from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.resume import Resume
from app.models.user import User
from app.schemas.resume import ResumeDetail, ResumeListResponse, ResumeOut
from app.services import document_service
from app.utils.exceptions import NotFoundError


def list_resumes(db: Session, user: User) -> ResumeListResponse:
    resumes = db.scalars(
        select(Resume).where(Resume.user_id == user.id).order_by(Resume.created_at.desc())
    ).all()
    return ResumeListResponse(
        items=[ResumeOut.model_validate(r) for r in resumes],
        total=len(resumes),
    )


def get_resume_model(db: Session, user: User, resume_id: UUID) -> Resume:
    resume = db.scalar(
        select(Resume).where(Resume.id == resume_id, Resume.user_id == user.id)
    )
    if resume is None:
        raise NotFoundError("Resume not found.")
    return resume


def get_resume(db: Session, user: User, resume_id: UUID) -> ResumeDetail:
    return ResumeDetail.model_validate(get_resume_model(db, user, resume_id))


def create_resume(
    db: Session,
    user: User,
    *,
    original_filename: str,
    content: bytes,
    make_selected: bool = True,
) -> ResumeDetail:
    stored = document_service.store_resume(user.id, original_filename, content)
    has_existing = db.scalar(select(Resume.id).where(Resume.user_id == user.id)) is not None
    selected = make_selected or not has_existing
    if selected:
        db.execute(update(Resume).where(Resume.user_id == user.id).values(is_selected=False))

    resume = Resume(
        user_id=user.id,
        original_filename=original_filename[:512],
        stored_filename=stored.stored_filename,
        file_type=stored.file_type,
        file_size=stored.file_size,
        extracted_text=stored.extracted_text,
        is_selected=selected,
    )
    db.add(resume)
    db.commit()
    db.refresh(resume)
    return ResumeDetail.model_validate(resume)


def select_resume(db: Session, user: User, resume_id: UUID) -> ResumeDetail:
    resume = get_resume_model(db, user, resume_id)
    db.execute(update(Resume).where(Resume.user_id == user.id).values(is_selected=False))
    resume.is_selected = True
    db.commit()
    db.refresh(resume)
    return ResumeDetail.model_validate(resume)


def delete_resume(db: Session, user: User, resume_id: UUID) -> None:
    resume = get_resume_model(db, user, resume_id)
    stored_filename = resume.stored_filename
    was_selected = resume.is_selected
    db.delete(resume)
    db.commit()
    document_service.delete_stored_resume(stored_filename)
    if was_selected:
        replacement = db.scalar(
            select(Resume)
            .where(Resume.user_id == user.id)
            .order_by(Resume.created_at.desc())
            .limit(1)
        )
        if replacement is not None:
            replacement.is_selected = True
            db.commit()


def selected_resume(db: Session, user: User) -> Resume | None:
    return db.scalar(
        select(Resume)
        .where(Resume.user_id == user.id, Resume.is_selected.is_(True))
        .limit(1)
    )

"""Resume persistence and private file storage."""

from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.config import settings
from app.models import Resume, User
from app.services import document_parser, skill_extractor
from app.utils.file_validation import InvalidFileError, validate_upload


def store_resume(db: Session, user: User, filename: str, content: bytes) -> Resume:
    try:
        file_type = validate_upload(filename, content)
    except InvalidFileError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    try:
        text = document_parser.extract_text(content, file_type)
    except document_parser.DocumentParseError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc

    upload_dir: Path = settings.upload_dir_path
    upload_dir.mkdir(parents=True, exist_ok=True)
    stored_filename = f"{uuid4()}.{file_type}"
    target = upload_dir / stored_filename
    try:
        target.write_bytes(content)
    except OSError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not store the uploaded file.",
        ) from exc

    try:
        resume = Resume(
            user_id=user.id,
            original_filename=Path(filename).name[:255],
            stored_filename=stored_filename,
            extracted_text=text,
            file_type=file_type,
            detected_skills=skill_extractor.skill_names(skill_extractor.extract_skills(text)),
        )
        db.add(resume)
        db.commit()
        db.refresh(resume)
        return resume
    except Exception:
        db.rollback()
        target.unlink(missing_ok=True)
        raise


def delete_resume(db: Session, resume: Resume) -> None:
    db.delete(resume)
    db.commit()
    stored = settings.upload_dir_path / resume.stored_filename
    try:
        stored.unlink(missing_ok=True)
    except OSError:
        pass

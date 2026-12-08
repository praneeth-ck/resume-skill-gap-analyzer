from __future__ import annotations

import logging
from dataclasses import dataclass
from pathlib import Path
from uuid import UUID, uuid4

from app.config import settings
from app.utils.file_validation import validate_and_extract

logger = logging.getLogger(__name__)


@dataclass
class StoredDocument:
    stored_filename: str
    file_type: str
    file_size: int
    extracted_text: str


def _resume_root() -> Path:
    root = settings.storage_path / "resumes"
    root.mkdir(parents=True, exist_ok=True)
    return root


def store_resume(user_id: UUID, original_filename: str, content: bytes) -> StoredDocument:
    """Validate, extract text, then store the original file in private app storage."""
    file_type, text, extension = validate_and_extract(original_filename, content)
    user_dir = _resume_root() / str(user_id)
    user_dir.mkdir(parents=True, exist_ok=True)
    safe_name = f"{uuid4().hex}{extension}"
    destination = user_dir / safe_name
    destination.write_bytes(content)
    return StoredDocument(
        stored_filename=f"{user_id}/{safe_name}",
        file_type=file_type,
        file_size=len(content),
        extracted_text=text,
    )


def delete_stored_resume(stored_filename: str) -> None:
    root = _resume_root().resolve()
    candidate = (root / stored_filename).resolve()
    try:
        candidate.relative_to(root)
    except ValueError:
        logger.warning("Refused to delete a resume path outside storage root")
        return
    try:
        candidate.unlink(missing_ok=True)
    except OSError:
        logger.warning("Failed to remove stored resume file")

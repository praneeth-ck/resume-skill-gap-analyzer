"""File extension, size and magic-byte validation for resume uploads."""

from io import BytesIO
from pathlib import Path
import zipfile

from app.config import settings

ALLOWED_EXTENSIONS = {".pdf": "pdf", ".docx": "docx"}


class InvalidFileError(Exception):
    """Raised when an upload is not an allowed, well-formed document."""


def validate_upload(filename: str, content: bytes) -> str:
    """Return the normalized file type, or raise ``InvalidFileError``."""
    if not filename or not content:
        raise InvalidFileError("Uploaded file is empty.")
    if len(content) > settings.MAX_UPLOAD_BYTES:
        raise InvalidFileError(
            f"File is too large. Maximum size is {settings.MAX_UPLOAD_BYTES // (1024 * 1024)} MB."
        )

    extension = Path(filename).suffix.lower()
    file_type = ALLOWED_EXTENSIONS.get(extension)
    if not file_type:
        raise InvalidFileError("Only PDF and DOCX files are supported.")

    if file_type == "pdf":
        if not content[:1024].lstrip().startswith(b"%PDF-"):
            raise InvalidFileError("File does not appear to be a valid PDF (magic bytes check failed).")
        return file_type

    # DOCX is an OOXML ZIP archive with a specific member layout.
    try:
        with zipfile.ZipFile(BytesIO(content)) as archive:
            names = set(archive.namelist())
    except (zipfile.BadZipFile, OSError):
        raise InvalidFileError("File does not appear to be a valid DOCX document.") from None
    if "[Content_Types].xml" not in names or "word/document.xml" not in names:
        raise InvalidFileError("File does not appear to be a valid DOCX document.")
    return file_type

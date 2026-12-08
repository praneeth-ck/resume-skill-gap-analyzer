from __future__ import annotations

import io
import zipfile

import fitz  # PyMuPDF
from docx import Document

from app.config import settings
from app.utils.exceptions import DocumentValidationError

ALLOWED_EXTENSIONS = {".pdf": "pdf", ".docx": "docx"}
PDF_MAGIC = b"%PDF-"


def validate_and_extract(filename: str, content: bytes) -> tuple[str, str, str]:
    """Validate a resume file and return (file_type, extracted_text, extension-safe name).

    Raises DocumentValidationError with an actionable message for any invalid input.
    """
    if not filename:
        raise DocumentValidationError("A filename is required.")

    lower = filename.lower()
    extension = None
    for ext in ALLOWED_EXTENSIONS:
        if lower.endswith(ext):
            extension = ext
            break
    if extension is None:
        raise DocumentValidationError("Only PDF (.pdf) and DOCX (.docx) resumes are supported.")

    if not content:
        raise DocumentValidationError("The uploaded file is empty.")

    if len(content) > settings.max_upload_bytes:
        limit_mb = settings.max_upload_bytes // (1024 * 1024)
        raise DocumentValidationError(f"File is too large. The maximum allowed size is {limit_mb} MB.")

    file_type = ALLOWED_EXTENSIONS[extension]
    if file_type == "pdf":
        if not content.startswith(PDF_MAGIC):
            raise DocumentValidationError("The file does not appear to be a valid PDF (missing PDF header).")
        text = extract_pdf_text(content)
    else:
        if not zipfile.is_zipfile(io.BytesIO(content)):
            raise DocumentValidationError("The file does not appear to be a valid DOCX archive.")
        try:
            with zipfile.ZipFile(io.BytesIO(content)) as archive:
                names = set(archive.namelist())
                if "word/document.xml" not in names or "[Content_Types].xml" not in names:
                    raise DocumentValidationError(
                        "The DOCX archive is missing required Word document parts."
                    )
        except zipfile.BadZipFile as exc:
            raise DocumentValidationError("The DOCX archive is corrupted.") from exc
        text = extract_docx_text(content)

    text = text.strip()
    if not text:
        if file_type == "pdf":
            raise DocumentValidationError(
                "No extractable text was found. This PDF may be a scanned image; "
                "please upload a text-based PDF or run OCR before uploading."
            )
        raise DocumentValidationError("No extractable text was found in this DOCX file.")

    return file_type, text, extension


def extract_pdf_text(content: bytes) -> str:
    try:
        document = fitz.open(stream=content, filetype="pdf")
    except Exception as exc:  # pragma: no cover - corrupted PDFs
        raise DocumentValidationError("The PDF could not be opened. It may be corrupted.") from exc

    try:
        pages = [page.get_text("text") for page in document]
    finally:
        document.close()
    return "\n".join(pages).strip()


def extract_docx_text(content: bytes) -> str:
    try:
        document = Document(io.BytesIO(content))
    except Exception as exc:  # pragma: no cover - corrupted DOCX
        raise DocumentValidationError("The DOCX could not be opened. It may be corrupted.") from exc

    parts: list[str] = []
    for paragraph in document.paragraphs:
        if paragraph.text.strip():
            parts.append(paragraph.text.strip())
    for table in document.tables:
        for row in table.rows:
            cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if cells:
                parts.append(" | ".join(cells))
    return "\n".join(parts).strip()

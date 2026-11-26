"""Text extraction from PDF and DOCX uploads. Never logs document contents."""

from io import BytesIO

from docx import Document


class DocumentParseError(Exception):
    """Raised when a document cannot be parsed or contains no extractable text."""


def extract_pdf_text(content: bytes) -> str:
    try:
        try:
            import pymupdf as fitz  # type: ignore
        except ImportError:  # pragma: no cover - older PyMuPDF versions
            import fitz  # type: ignore

        document = fitz.open(stream=content, filetype="pdf")
        try:
            text = "\n".join(page.get_text("text") for page in document)
        finally:
            document.close()
    except Exception as exc:
        raise DocumentParseError("The PDF could not be read; it may be corrupted.") from exc

    if not text.strip():
        raise DocumentParseError(
            "No extractable text was found in this PDF. Scanned PDFs are not supported because OCR is not implemented."
        )
    return text.strip()


def extract_docx_text(content: bytes) -> str:
    try:
        document = Document(BytesIO(content))
        parts = [paragraph.text for paragraph in document.paragraphs]
        for table in document.tables:
            for row in table.rows:
                parts.extend(cell.text for cell in row.cells)
        text = "\n".join(parts)
    except Exception as exc:
        raise DocumentParseError("The DOCX could not be read; it may be corrupted.") from exc

    if not text.strip():
        raise DocumentParseError("No extractable text was found in this DOCX document.")
    return text.strip()


def extract_text(content: bytes, file_type: str) -> str:
    if file_type == "pdf":
        return extract_pdf_text(content)
    if file_type == "docx":
        return extract_docx_text(content)
    raise DocumentParseError("Unsupported file type.")

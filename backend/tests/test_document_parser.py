"""Direct document extraction tests."""

import pytest

from app.services.document_parser import (
    DocumentParseError,
    extract_docx_text,
    extract_pdf_text,
    extract_text,
)
from tests.conftest import sample_docx, sample_pdf


def test_pdf_text_extraction():
    text = extract_pdf_text(sample_pdf("Machine Learning with Python"))
    assert "Machine Learning" in text
    assert "Python" in text


def test_docx_text_extraction():
    text = extract_docx_text(sample_docx("Kubernetes and Docker"))
    assert "Kubernetes" in text
    assert "Docker" in text


def test_scanned_pdf_raises_clear_error():
    import pymupdf

    document = pymupdf.open()
    document.new_page()
    content = document.tobytes()
    document.close()
    with pytest.raises(DocumentParseError, match="OCR"):
        extract_pdf_text(content)


def test_corrupted_document_raises():
    with pytest.raises(DocumentParseError):
        extract_docx_text(b"not a docx")


def test_unsupported_type_raises():
    with pytest.raises(DocumentParseError):
        extract_text(b"anything", "txt")

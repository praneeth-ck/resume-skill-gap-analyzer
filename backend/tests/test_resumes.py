"""Resume upload, validation, ownership and private storage tests."""

import pymupdf

from app.config import settings
from app.models import Resume
from tests.conftest import auth_headers, sample_docx, sample_pdf


def test_upload_pdf_and_view_extracted_text(client, db):
    headers = auth_headers(client)
    response = client.post(
        "/api/resumes/upload",
        headers=headers,
        files={"file": ("resume.pdf", sample_pdf(), "application/pdf")},
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["file_type"] == "pdf"
    assert "Python" in body["extracted_text"]
    record = db.get(Resume, body["id"])
    assert record.extracted_text == body["extracted_text"]

    detail = client.get(f"/api/resumes/{body['id']}", headers=headers)
    assert detail.status_code == 200
    assert detail.json()["extracted_text"] == body["extracted_text"]
    assert (settings.upload_dir_path / record.stored_filename).exists()


def test_upload_docx(client):
    headers = auth_headers(client)
    response = client.post(
        "/api/resumes/upload",
        headers=headers,
        files={"file": ("cv.docx", sample_docx(), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
    )
    assert response.status_code == 201, response.text
    assert response.json()["file_type"] == "docx"


def test_rejects_unsupported_extension(client):
    headers = auth_headers(client)
    response = client.post(
        "/api/resumes/upload", headers=headers, files={"file": ("resume.txt", b"hello", "text/plain")}
    )
    assert response.status_code == 400


def test_rejects_fake_magic_bytes(client):
    headers = auth_headers(client)
    response = client.post(
        "/api/resumes/upload",
        headers=headers,
        files={"file": ("resume.pdf", b"this is not a pdf", "application/pdf")},
    )
    assert response.status_code == 400


def test_rejects_scanned_pdf_without_text(client):
    headers = auth_headers(client)
    document = pymupdf.open()
    document.new_page()
    content = document.tobytes()
    document.close()
    response = client.post(
        "/api/resumes/upload", headers=headers, files={"file": ("scan.pdf", content, "application/pdf")}
    )
    assert response.status_code == 422
    assert "OCR" in response.json()["detail"]


def test_rejects_oversized_file(client):
    headers = auth_headers(client)
    response = client.post(
        "/api/resumes/upload",
        headers=headers,
        files={"file": ("big.pdf", b"%PDF-" + b"0" * (6 * 1024 * 1024), "application/pdf")},
    )
    assert response.status_code == 413


def test_cannot_access_another_users_resume(client):
    owner_headers = auth_headers(client, "owner@example.com")
    created = client.post(
        "/api/resumes/upload",
        headers=owner_headers,
        files={"file": ("resume.pdf", sample_pdf(), "application/pdf")},
    ).json()

    other_headers = auth_headers(client, "other@example.com")
    assert client.get(f"/api/resumes/{created['id']}", headers=other_headers).status_code == 404
    assert client.delete(f"/api/resumes/{created['id']}", headers=other_headers).status_code == 404


def test_delete_resume_removes_private_file(client, db):
    headers = auth_headers(client)
    created = client.post(
        "/api/resumes/upload",
        headers=headers,
        files={"file": ("resume.pdf", sample_pdf(), "application/pdf")},
    ).json()
    record = db.get(Resume, created["id"])
    path = settings.upload_dir_path / record.stored_filename
    assert path.exists()
    assert client.delete(f"/api/resumes/{created['id']}", headers=headers).status_code == 204
    assert not path.exists()
    assert client.get("/api/resumes", headers=headers).json()["total"] == 0

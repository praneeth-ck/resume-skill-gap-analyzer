from pathlib import Path

from app.config import settings
from tests.conftest import make_blank_pdf, make_docx, make_pdf

RESUME_TEXT = """Jane Doe
Software Engineer
Experience: 4 years building React and TypeScript web applications.
Skills: React, TypeScript, JavaScript, REST APIs, SQL, Git.
Projects: Built a customer dashboard with React and a FastAPI service.
Education: BSc Computer Science.
"""


def _upload(client, auth, filename, content, content_type="application/pdf", make_selected=True):
    return client.post(
        "/api/resumes/upload",
        headers=auth.headers,
        files={"file": (filename, content, content_type)},
        data={"make_selected": str(make_selected).lower()},
    )


def test_upload_pdf_and_inspect_extracted_text(client, auth):
    response = _upload(client, auth, "jane.pdf", make_pdf(RESUME_TEXT))
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["file_type"] == "pdf"
    assert "React" in body["extracted_text"]
    assert body["is_selected"] is True

    stored = settings.storage_path / "resumes" / str(auth.user_id)
    assert stored.exists()
    assert any(path.suffix == ".pdf" for path in stored.iterdir())

    listed = client.get("/api/resumes", headers=auth.headers)
    assert listed.status_code == 200
    assert listed.json()["total"] == 1

    detail = client.get(f"/api/resumes/{body['id']}", headers=auth.headers)
    assert detail.status_code == 200
    assert "FastAPI" in detail.json()["extracted_text"]

    deleted = client.delete(f"/api/resumes/{body['id']}", headers=auth.headers)
    assert deleted.status_code == 204
    assert not any(stored.iterdir())


def test_upload_docx_and_selection(client, auth):
    first = _upload(
        client,
        auth,
        "first.docx",
        make_docx(RESUME_TEXT),
        content_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )
    assert first.status_code == 201, first.text
    assert first.json()["file_type"] == "docx"
    assert "React" in first.json()["extracted_text"]

    second = _upload(
        client,
        auth,
        "second.docx",
        make_docx("Second resume with Python and SQLAlchemy experience."),
        content_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        make_selected=False,
    )
    assert second.status_code == 201
    assert second.json()["is_selected"] is False

    selected = client.put(f"/api/resumes/{second.json()['id']}/select", headers=auth.headers)
    assert selected.status_code == 200
    assert selected.json()["is_selected"] is True

    detail = client.get(f"/api/resumes/{first.json()['id']}", headers=auth.headers)
    assert detail.json()["is_selected"] is False


def test_reject_invalid_files(client, auth):
    bad_ext = _upload(client, auth, "resume.txt", b"hello", "text/plain")
    assert bad_ext.status_code == 422

    bad_pdf = _upload(client, auth, "resume.pdf", b"not a real pdf", "application/pdf")
    assert bad_pdf.status_code == 422
    assert "PDF" in bad_pdf.json()["detail"]

    scanned = _upload(client, auth, "scanned.pdf", make_blank_pdf())
    assert scanned.status_code == 422
    assert "scanned" in scanned.json()["detail"]

    bad_docx = _upload(
        client,
        auth,
        "resume.docx",
        b"not a zip",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    )
    assert bad_docx.status_code == 422

    oversized = _upload(client, auth, "large.pdf", b"%PDF-" + b"0" * (5 * 1024 * 1024))
    assert oversized.status_code == 422
    assert "too large" in oversized.json()["detail"].lower()


def test_resume_ownership_isolation(client, auth, auth2):
    uploaded = _upload(client, auth, "mine.pdf", make_pdf(RESUME_TEXT))
    resume_id = uploaded.json()["id"]
    assert client.get(f"/api/resumes/{resume_id}", headers=auth2.headers).status_code == 404
    assert client.delete(f"/api/resumes/{resume_id}", headers=auth2.headers).status_code == 404
    assert client.get("/api/resumes", headers=auth2.headers).json()["total"] == 0

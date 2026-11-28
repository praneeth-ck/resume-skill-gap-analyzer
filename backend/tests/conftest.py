"""Isolated in-memory test database and API client (no PostgreSQL required)."""

import os
from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

os.environ.setdefault("DATABASE_URL", "sqlite://")
os.environ.setdefault("SECRET_KEY", "test-secret-key-not-for-production")

from app.config import settings  # noqa: E402
from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.services import gemini_service  # noqa: E402

test_engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(bind=test_engine, autoflush=False, expire_on_commit=False)


def override_get_db():
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(autouse=True)
def clean_state(tmp_path):
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    settings.UPLOAD_DIR = str(tmp_path / "uploads")
    yield


@pytest.fixture(autouse=True)
def offline_gemini(monkeypatch):
    """All tests run without a real key; AI calls must be mocked explicitly."""
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")
    monkeypatch.setattr(settings, "GEMINI_ENABLED", False)
    gemini_service.clear_cache()
    gemini_service.reset_rate_limits()
    yield


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def db():
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


def register(client: TestClient, email: str = "user@example.com", password: str = "StrongPass123!"):
    response = client.post(
        "/api/auth/register",
        json={"name": "Test User", "email": email, "password": password, "confirm_password": password},
    )
    assert response.status_code == 201
    return response.json()


def auth_headers(client: TestClient, email: str = "user@example.com", password: str = "StrongPass123!"):
    register(client, email, password)
    response = client.post("/api/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def sample_pdf(text: str = "Python developer with React and PostgreSQL experience") -> bytes:
    import pymupdf

    document = pymupdf.open()
    page = document.new_page()
    page.insert_text((72, 72), text)
    data = document.tobytes()
    document.close()
    return data


def sample_docx(text: str = "Python developer with Docker and Git experience") -> bytes:
    from docx import Document

    document = Document()
    document.add_paragraph(text)
    buffer = BytesIO()
    document.save(buffer)
    return buffer.getvalue()

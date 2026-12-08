import io
import os
from dataclasses import dataclass
from pathlib import Path
from unittest.mock import AsyncMock
from uuid import UUID

import pytest
from docx import Document
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

os.environ["ENVIRONMENT"] = "test"
os.environ["DATABASE_URL"] = "sqlite://"
os.environ["GEMINI_ENABLED"] = "false"
os.environ["GEMINI_API_KEY"] = ""
os.environ["JWT_SECRET"] = "test-secret-that-is-long-enough-for-testing-only"
os.environ["STORAGE_DIR"] = "./test_storage"

import app.models  # noqa: E402,F401
from app.config import settings  # noqa: E402
from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models.user import User  # noqa: E402
from app.services.gemini_service import gemini_service  # noqa: E402


@pytest.fixture(autouse=True)
def isolated_storage(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "storage_dir", str(tmp_path / "storage"))
    yield


@pytest.fixture()
def engine():
    test_engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(test_engine, "connect")
    def _fk_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(test_engine)
    yield test_engine
    Base.metadata.drop_all(test_engine)
    test_engine.dispose()


@pytest.fixture()
def session_factory(engine):
    return sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


@pytest.fixture()
def db(session_factory):
    session = session_factory()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def client(session_factory):
    def override_get_db():
        session = session_factory()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@dataclass
class AuthSession:
    headers: dict
    user_id: UUID
    email: str
    password: str


def register(client: TestClient, email: str, password: str = "Str0ngPass!123") -> AuthSession:
    response = client.post(
        "/api/auth/register",
        json={"email": email, "password": password, "full_name": "Test User"},
    )
    assert response.status_code == 201, response.text
    data = response.json()
    return AuthSession(
        headers={"Authorization": f"Bearer {data['access_token']}"},
        user_id=UUID(data["user"]["id"]),
        email=email,
        password=password,
    )


@pytest.fixture()
def auth(client) -> AuthSession:
    return register(client, "user1@example.com")


@pytest.fixture()
def auth2(client) -> AuthSession:
    return register(client, "user2@example.com")


@pytest.fixture()
def mock_gemini(monkeypatch) -> AsyncMock:
    mock = AsyncMock()
    monkeypatch.setattr(gemini_service, "generate_json", mock)
    return mock


def make_pdf(text: str) -> bytes:
    import fitz

    document = fitz.open()
    page = document.new_page()
    page.insert_textbox(fitz.Rect(50, 50, 550, 750), text, fontsize=11)
    payload = document.tobytes()
    document.close()
    return payload


def make_blank_pdf() -> bytes:
    import fitz

    document = fitz.open()
    document.new_page()
    payload = document.tobytes()
    document.close()
    return payload


def make_docx(text: str) -> bytes:
    document = Document()
    for line in text.splitlines():
        document.add_paragraph(line)
    buffer = io.BytesIO()
    document.save(buffer)
    return buffer.getvalue()


def get_user(db: Session, auth: AuthSession) -> User:
    return db.get(User, auth.user_id)


@pytest.fixture()
def storage_dir() -> Path:
    return settings.storage_path

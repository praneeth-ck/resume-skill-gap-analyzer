"""Authentication, JWT validation and password security tests."""

from app.models import User
from tests.conftest import auth_headers, register


def test_registration_creates_hashed_password(client, db):
    user = register(client)
    record = db.query(User).filter(User.email == user["email"]).one()
    assert record.password_hash != "StrongPass123!"
    assert record.password_hash.startswith("$argon2")
    assert "password_hash" not in user


def test_duplicate_registration_conflict(client):
    register(client)
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Other",
            "email": "user@example.com",
            "password": "StrongPass123!",
            "confirm_password": "StrongPass123!",
        },
    )
    assert response.status_code == 409


def test_password_confirmation_validation(client):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Other",
            "email": "new@example.com",
            "password": "StrongPass123!",
            "confirm_password": "Different123!",
        },
    )
    assert response.status_code == 422


def test_login_and_current_user(client):
    headers = auth_headers(client)
    response = client.get("/api/auth/me", headers=headers)
    assert response.status_code == 200
    assert response.json()["email"] == "user@example.com"


def test_wrong_password_rejected(client):
    register(client)
    response = client.post(
        "/api/auth/login", json={"email": "user@example.com", "password": "WrongPass123!"}
    )
    assert response.status_code == 401


def test_invalid_and_missing_tokens_rejected(client):
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer not-a-token"}).status_code == 401
    assert client.get("/api/auth/me").status_code == 401


def test_expired_token_rejected(client):
    from datetime import timedelta

    from app.utils.security import create_access_token, decode_access_token

    register(client)
    token = create_access_token("some-id", expires_delta=timedelta(seconds=-10))
    assert decode_access_token(token) is None
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401

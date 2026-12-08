from uuid import UUID

from sqlalchemy import select

from app.models.user import User
from app.utils.security import verify_password
from tests.conftest import register


def test_register_login_and_hash(client, db):
    response = client.post(
        "/api/auth/register",
        json={"email": "New.User@Example.com", "password": "Str0ngPass!123", "full_name": "New User"},
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["user"]["email"] == "new.user@example.com"
    assert "password" not in body["user"]
    assert "password_hash" not in body["user"]
    assert body["token_type"] == "bearer"

    user = db.scalar(select(User).where(User.email == "new.user@example.com"))
    assert user is not None
    assert user.password_hash.startswith("$argon2")
    assert verify_password("Str0ngPass!123", user.password_hash)
    assert not verify_password("wrong-password", user.password_hash)

    login = client.post(
        "/api/auth/login",
        json={"email": "new.user@example.com", "password": "Str0ngPass!123"},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["full_name"] == "New User"


def test_duplicate_email_and_bad_login(client):
    register(client, "duplicate@example.com")
    duplicate = client.post(
        "/api/auth/register",
        json={"email": "duplicate@example.com", "password": "Str0ngPass!123"},
    )
    assert duplicate.status_code == 409

    bad_login = client.post(
        "/api/auth/login",
        json={"email": "duplicate@example.com", "password": "WrongPassword!1"},
    )
    assert bad_login.status_code == 401

    unknown_login = client.post(
        "/api/auth/login",
        json={"email": "nobody@example.com", "password": "Str0ngPass!123"},
    )
    assert unknown_login.status_code == 401


def test_protected_route_and_logout_revocation(client, auth):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers=auth.headers).status_code == 200

    update = client.put(
        "/api/auth/me", headers=auth.headers, json={"full_name": "Updated Name"}
    )
    assert update.status_code == 200
    assert update.json()["full_name"] == "Updated Name"

    logout = client.post("/api/auth/logout", headers=auth.headers)
    assert logout.status_code == 200
    assert client.get("/api/auth/me", headers=auth.headers).status_code == 401


def test_weak_password_validation_does_not_echo_password(client):
    response = client.post(
        "/api/auth/register",
        json={"email": "weak@example.com", "password": "short"},
    )
    assert response.status_code == 422
    assert '"short"' not in response.text
    assert '"input"' not in response.text
    assert response.json()["detail"] == "Request validation failed."

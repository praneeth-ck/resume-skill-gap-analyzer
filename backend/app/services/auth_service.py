from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.user import User
from app.schemas.auth import AuthResponse, LoginRequest, RegisterRequest, UserOut
from app.utils.exceptions import AuthError, ConflictError
from app.utils.security import create_access_token, hash_password, verify_password


def _auth_response(user: User) -> AuthResponse:
    return AuthResponse(
        access_token=create_access_token(str(user.id), user.token_version),
        user=UserOut.model_validate(user),
    )


def register_user(db: Session, payload: RegisterRequest) -> AuthResponse:
    email = payload.email.lower().strip()
    existing = db.scalar(select(User.id).where(User.email == email))
    if existing:
        raise ConflictError("An account with this email already exists.")

    user = User(
        email=email,
        full_name=(payload.full_name or "").strip() or None,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("An account with this email already exists.") from exc
    db.refresh(user)
    return _auth_response(user)


def login_user(db: Session, payload: LoginRequest) -> AuthResponse:
    email = payload.email.lower().strip()
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise AuthError("Invalid email or password.")
    return _auth_response(user)


def logout_user(db: Session, user: User) -> None:
    """Invalidate all existing JWTs for this user by bumping token_version."""
    user.token_version += 1
    db.commit()


def update_profile(db: Session, user: User, full_name: str | None) -> User:
    if full_name is not None:
        user.full_name = full_name.strip() or None
    db.commit()
    db.refresh(user)
    return user

from __future__ import annotations

from uuid import UUID

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.utils.security import decode_access_token

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)


def get_current_user(
    token: str | None = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    credentials_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if not token:
        raise credentials_error
    try:
        payload = decode_access_token(token)
        subject = payload.get("sub")
        token_version = int(payload.get("ver", 0))
        if not subject:
            raise ValueError("Missing subject")
        user_id = UUID(subject)
    except (ValueError, TypeError):
        raise credentials_error from None

    user = db.scalar(select(User).where(User.id == user_id))
    if user is None or user.token_version != token_version:
        raise credentials_error
    return user

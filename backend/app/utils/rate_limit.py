from __future__ import annotations

import threading
import time
from collections import defaultdict, deque
from uuid import UUID

from fastapi import Depends, HTTPException, status

from app.config import settings
from app.utils.dependencies import get_current_user


class SlidingWindowLimiter:
    """Small per-process, per-user limiter for AI endpoints.

    For multi-worker production deployments back this with Redis.
    """

    def __init__(self, limit: int, window_seconds: int = 60):
        self.limit = limit
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def check(self, key: str) -> None:
        now = time.monotonic()
        with self._lock:
            hits = self._hits[key]
            while hits and now - hits[0] > self.window_seconds:
                hits.popleft()
            if len(hits) >= self.limit:
                retry_after = max(1, int(self.window_seconds - (now - hits[0])))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=f"AI request rate limit reached. Please retry in about {retry_after} seconds.",
                    headers={"Retry-After": str(retry_after)},
                )
            hits.append(now)


limiter = SlidingWindowLimiter(settings.ai_rate_limit_per_minute)


def ai_rate_limit(user=Depends(get_current_user)) -> None:
    if settings.environment.lower() == "test":
        return
    limiter.check(str(user.id))

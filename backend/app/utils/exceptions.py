from __future__ import annotations


class AppError(Exception):
    status_code = 400
    code = "application_error"

    def __init__(self, message: str, *, status_code: int | None = None):
        super().__init__(message)
        self.message = message
        if status_code is not None:
            self.status_code = status_code


class NotFoundError(AppError):
    status_code = 404
    code = "not_found"


class ConflictError(AppError):
    status_code = 409
    code = "conflict"


class AuthError(AppError):
    status_code = 401
    code = "unauthorized"


class ForbiddenError(AppError):
    status_code = 403
    code = "forbidden"


class DocumentValidationError(AppError):
    status_code = 422
    code = "document_validation_error"


class AIServiceUnavailableError(AppError):
    status_code = 503
    code = "ai_unavailable"


class AIResponseValidationError(AppError):
    status_code = 502
    code = "ai_invalid_response"


class AIRateLimitError(AppError):
    status_code = 429
    code = "ai_rate_limited"


class AITimeoutError(AppError):
    status_code = 504
    code = "ai_timeout"

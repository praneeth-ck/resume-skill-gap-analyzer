"""FastAPI application entry point."""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app import models  # noqa: F401 - registers ORM tables
from app.config import settings
from app.database import Base, engine
from app.routers import ai_analysis, analyses, auth, interview, jobs, learning, resumes

logger = logging.getLogger("resume_analyzer")

# Creates tables for local development. Alembic remains the migration source of truth.
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Resume Skill Gap Analyzer",
    version="1.1.0",
    description=(
        "Compare resume text with job descriptions, understand detected skill gaps, and use "
        "optional Gemini-powered AI explanations, learning plans and interview practice."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

for router in (
    auth.router,
    resumes.router,
    jobs.router,
    analyses.router,
    ai_analysis.router,
    learning.router,
    interview.router,
):
    app.include_router(router)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    errors = [
        {"field": ".".join(str(part) for part in error.get("loc", [])[1:]), "message": error.get("msg", "Invalid value")}
        for error in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": "Invalid request", "errors": errors})


@app.exception_handler(Exception)
async def unhandled_error_handler(request: Request, exc: Exception) -> JSONResponse:
    # Never log request bodies, resume contents, tokens, or passwords.
    logger.exception("Unhandled error while processing %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


@app.get("/health", tags=["system"])
def health() -> dict[str, str]:
    return {"status": "ok"}

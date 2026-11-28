"""Central application configuration loaded from environment variables."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Environment-driven settings. Never put real secrets in source control."""

    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore", case_sensitive=False
    )

    DATABASE_URL: str = "postgresql+psycopg2://postgres:postgres@localhost:5432/resume_analyzer"
    SECRET_KEY: str = "dev-only-change-me-with-a-long-random-secret"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    UPLOAD_DIR: str = "uploads"
    MAX_UPLOAD_BYTES: int = 5 * 1024 * 1024
    SPACY_MODEL: str = "en_core_web_sm"

    # Optional Google Gemini integration. The key stays on the backend only.
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"
    GEMINI_ENABLED: bool = True
    GEMINI_TIMEOUT_SECONDS: int = 30
    GEMINI_MAX_OUTPUT_TOKENS: int = 4096
    GEMINI_TEMPERATURE: float = 0.2
    AI_CACHE_TTL_SECONDS: int = 3600
    AI_RATE_LIMIT_PER_MINUTE: int = 20
    MAX_AI_TEXT_CHARS: int = 12000
    MAX_INTERVIEW_QUESTIONS: int = 10

    @property
    def gemini_enabled(self) -> bool:
        """Gemini is used only when a key is configured and it is not disabled."""
        return bool(self.GEMINI_ENABLED and self.GEMINI_API_KEY.strip())

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def upload_dir_path(self):
        from pathlib import Path

        path = Path(self.UPLOAD_DIR)
        if not path.is_absolute():
            path = Path(__file__).resolve().parent.parent / path
        return path


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()

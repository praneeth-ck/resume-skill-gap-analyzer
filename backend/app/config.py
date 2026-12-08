from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration loaded from environment variables / .env."""

    app_name: str = "Resume Skill Gap Analyzer"
    environment: str = "development"
    api_prefix: str = "/api"

    database_url: str = (
        "postgresql+psycopg://postgres:postgres@localhost:5432/resume_gap"
    )

    jwt_secret: str = "development-only-secret-change-me-please-32chars"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 1440

    cors_origins: str = "http://localhost:5173"

    storage_dir: str = "./storage"
    max_upload_bytes: int = 5 * 1024 * 1024

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    gemini_enabled: bool = True
    gemini_timeout_seconds: int = 45
    gemini_max_output_tokens: int = 8192
    gemini_temperature: float = 0.2
    max_ai_text_chars: int = 20000

    ai_rate_limit_per_minute: int = 30

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def storage_path(self) -> Path:
        return Path(self.storage_dir).resolve()

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key.strip()) and self.gemini_enabled


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()

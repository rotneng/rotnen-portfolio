import json
from functools import lru_cache
from pathlib import Path
from typing import Annotated

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Portfolio API"
    app_env: str = "development"
    debug: bool = False
    database_url: str
    cors_origins: Annotated[list[str], NoDecode] = ["http://localhost:5173"]
    rate_limit_default: str = "60/minute"
    auth_rate_limit: str = "5/minute"
    contact_rate_limit: str = "5/minute"
    db_pool_size: int = 5
    db_max_overflow: int = 10

    # JWT Authentication
    jwt_secret_key: str = Field(min_length=32)
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = 60

    # Initial Admin Seeding (CLI script only; never exposed via public API)
    initial_admin_email: str | None = None
    initial_admin_password: str | None = None

    # Cloudinary Image Uploads
    cloudinary_cloud_name: str | None = None
    cloudinary_api_key: str | None = None
    cloudinary_api_secret: str | None = None
    cloudinary_upload_folder: str = "portfolio/projects"

    # Email Notifications (SMTP or WazobiaMail API)
    contact_notification_email: str | None = None
    mail_from_email: str | None = None
    wazobia_mail_sending_api_key: str | None = None
    wazobia_mail_api_url: str = "https://app.wazobiamail.com/api/v1/sending/messages"
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: str | None = None
    smtp_use_tls: bool = True
    smtp_use_ssl: bool = False

    @property
    def is_production(self) -> bool:
        return self.app_env.strip().lower() == "production"

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: object) -> list[str]:
        if isinstance(value, list):
            return [str(origin).strip().rstrip("/") for origin in value if str(origin).strip()]
        if isinstance(value, str):
            raw = value.strip()
            if not raw:
                return []
            if raw.startswith("["):
                parsed = json.loads(raw)
                if not isinstance(parsed, list):
                    raise ValueError("CORS_ORIGINS JSON value must be a list of URLs")
                return [str(origin).strip().rstrip("/") for origin in parsed if str(origin).strip()]
            return [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]
        raise ValueError("CORS_ORIGINS must be a JSON array or comma-separated string")

    @model_validator(mode="after")
    def enforce_production_safety(self) -> "Settings":
        if self.is_production:
            self.debug = False
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()

"""Application settings.

Values come from environment variables, optionally loaded from ``backend/.env``.
The defaults are safe/realistic development values only; production deployments
must provide their own ``DATABASE_URL`` and ``JWT_SECRET``.
"""

from __future__ import annotations

import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[2]


def _load_dotenv(path: Path) -> None:
    """Minimal .env loader (KEY=VALUE, # comments, optional quotes).

    Existing environment variables always win, which keeps test overrides and
    shell-provided secrets authoritative.
    """

    if not path.exists():
        return
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip()
        if value and value[0] == value[-1] and value[0] in {"'", '"'}:
            value = value[1:-1]
        os.environ.setdefault(key, value)


_load_dotenv(BACKEND_DIR / ".env")


def _env_int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, str(default)))
    except ValueError:
        return default


def _env_list(name: str, default: str) -> list[str]:
    return [item.strip() for item in os.getenv(name, default).split(",") if item.strip()]


class Settings:
    def __init__(self) -> None:
        self.app_name: str = os.getenv("APP_NAME", "Online Recruitment Platform API")
        self.environment: str = os.getenv("ENVIRONMENT", "development")
        self.debug: bool = os.getenv("DEBUG", "true").lower() in {"1", "true", "yes", "on"}

        self.database_url: str = os.getenv(
            "DATABASE_URL",
            "postgresql+pg8000://ddavin@localhost:5432/recruitment",
        )
        self.db_echo: bool = os.getenv("DB_ECHO", "false").lower() in {"1", "true", "yes", "on"}

        # Dev-only default; override with a strong secret through .env.
        self.jwt_secret: str = os.getenv(
            "JWT_SECRET",
            "dev-only-secret-change-me-4f8c1d2e9b7a",
        )
        self.jwt_algorithm: str = os.getenv("JWT_ALGORITHM", "HS256")
        self.access_token_expire_minutes: int = _env_int("ACCESS_TOKEN_EXPIRE_MINUTES", 60 * 24)

        # bcrypt cost >= 12 for production; tests may lower this for speed.
        self.bcrypt_rounds: int = max(4, _env_int("BCRYPT_ROUNDS", 12))

        self.cors_origins: list[str] = _env_list(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173",
        )

        self.log_level: str = os.getenv("LOG_LEVEL", "INFO").upper()
        self.api_prefix: str = "/api"


settings = Settings()


if settings.environment == "production" and settings.jwt_secret.startswith("dev-only"):
    raise RuntimeError("JWT_SECRET must be configured before running in production")

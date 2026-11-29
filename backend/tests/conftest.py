"""Pytest fixtures backed by a real PostgreSQL test database.

The suite never touches the development/production database: ``DATABASE_URL`` is
overridden here and the database name must end with ``_test``.
"""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
PROJECT_DIR = BACKEND_DIR.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

TEST_DATABASE_URL = os.getenv(
    "TEST_DATABASE_URL",
    "postgresql+pg8000://ddavin@localhost:5432/recruitment_test",
)

# These must be set before app.core.config / app.db.session are imported.
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ.setdefault("ENVIRONMENT", "test")
os.environ.setdefault("BCRYPT_ROUNDS", "4")
os.environ.setdefault("JWT_SECRET", "test-only-jwt-secret-0123456789abcdef")
os.environ.setdefault("LOG_LEVEL", "WARNING")

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine, text  # noqa: E402
from sqlalchemy.engine import make_url  # noqa: E402

from app.core.security import hash_password  # noqa: E402
from app.db.session import SessionLocal  # noqa: E402
from app.main import app  # noqa: E402
from app.models import City, Industry, Skill, UserAccount  # noqa: E402
from tests.helpers import (  # noqa: E402
    ADMIN_EMAIL,
    ADMIN_PASSWORD,
    create_company,
    create_published_job,
    login,
    register,
)

SCHEMA_FILE = PROJECT_DIR / "db" / "schema.sql"
SEED_FILE = PROJECT_DIR / "db" / "seed.sql"

DROP_OBJECTS_SQL = """
DROP TABLE IF EXISTS
    admin_audit_log, application_status_history, notification, application,
    job, company, seeker_skill, seeker_experience, seeker_education,
    seeker_profile, user_account, skill, city, industry
CASCADE;
DROP TYPE IF EXISTS
    notification_type, application_status, company_size, education_level,
    experience_level, job_type, job_status, company_status, user_status,
    user_role
CASCADE;
DROP FUNCTION IF EXISTS set_updated_at() CASCADE;
DROP EXTENSION IF EXISTS pg_trgm CASCADE;
DROP EXTENSION IF EXISTS pgcrypto CASCADE;
"""

TRUNCATE_SQL = """
TRUNCATE TABLE
    admin_audit_log, application_status_history, notification, application,
    job, company, seeker_skill, seeker_experience, seeker_education,
    seeker_profile, user_account, skill, city, industry
RESTART IDENTITY CASCADE
"""


def _psql_binary() -> str:
    candidate = os.getenv("PSQL_BIN")
    if candidate and Path(candidate).exists():
        return candidate
    for path in (
        "/opt/homebrew/opt/postgresql@16/bin/psql",
        "/opt/homebrew/bin/psql",
        "/usr/local/bin/psql",
    ):
        if Path(path).exists():
            return path
    found = shutil.which("psql")
    if not found:
        raise RuntimeError("psql executable not found; set PSQL_BIN")
    return found


def _ensure_database(url) -> None:
    database = url.database or ""
    if not database.endswith("_test"):
        raise RuntimeError(
            f"Refusing to run tests against database {database!r}; "
            "the test database name must end with '_test'"
        )

    admin_engine = create_engine(
        url.set(database="postgres"),
        isolation_level="AUTOCOMMIT",
        future=True,
    )
    try:
        with admin_engine.connect() as connection:
            exists = connection.execute(
                text("SELECT 1 FROM pg_database WHERE datname = :name"),
                {"name": database},
            ).scalar()
            if not exists:
                connection.execute(text(f'CREATE DATABASE "{database}"'))
    finally:
        admin_engine.dispose()


def _psql(url, arguments: list[str]) -> None:
    command = [_psql_binary(), "-w"]
    if url.host:
        command += ["-h", str(url.host)]
    if url.port:
        command += ["-p", str(url.port)]
    if url.username:
        command += ["-U", str(url.username)]
    command += ["-d", str(url.database), "-v", "ON_ERROR_STOP=1", *arguments]

    env = os.environ.copy()
    if url.password:
        env["PGPASSWORD"] = str(url.password)

    result = subprocess.run(command, capture_output=True, text=True, env=env)
    if result.returncode != 0:
        raise RuntimeError(
            f"psql failed ({' '.join(command)}):\n{result.stdout}\n{result.stderr}"
        )


@pytest.fixture(scope="session")
def prepared_database():
    url = make_url(TEST_DATABASE_URL)
    _ensure_database(url)
    _psql(url, ["-c", DROP_OBJECTS_SQL])
    _psql(url, ["-f", str(SCHEMA_FILE)])
    _psql(url, ["-f", str(SEED_FILE)])
    yield


@pytest.fixture(scope="session")
def admin_password_hash() -> str:
    return hash_password(ADMIN_PASSWORD)


@pytest.fixture(autouse=True)
def clean_database(prepared_database, admin_password_hash):
    with SessionLocal() as db:
        db.execute(text(TRUNCATE_SQL))
        db.add_all(
            [
                Industry(name="互联网"),
                Industry(name="金融"),
                Industry(name="教育"),
                City(name="香港", code="HKG"),
                City(name="深圳", code="SZX"),
                Skill(name="Java"),
                Skill(name="Python"),
                Skill(name="SQL"),
                UserAccount(
                    email=ADMIN_EMAIL,
                    password_hash=admin_password_hash,
                    role="ADMIN",
                    status="ACTIVE",
                    session_version=0,
                ),
            ]
        )
        db.commit()
    yield


@pytest.fixture
def client(clean_database):
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def admin_token(client) -> str:
    return login(client, ADMIN_EMAIL, ADMIN_PASSWORD)


@pytest.fixture
def seeker(client):
    data = register(
        client,
        "SEEKER",
        email="seeker@test.local",
        full_name="Alice Chen",
    )
    token = login(client, "seeker@test.local")
    return SimpleNamespace(token=token, user_id=data["user_id"], email="seeker@test.local")


@pytest.fixture
def company_account(client):
    data = register(client, "COMPANY", email="company@test.local")
    token = login(client, "company@test.local")
    company = create_company(client, token)
    return SimpleNamespace(
        token=token,
        user_id=data["user_id"],
        email="company@test.local",
        company_id=company["id"],
        name=company["name"],
    )


@pytest.fixture
def job(client, company_account):
    data = create_published_job(client, company_account.token, "Backend Engineer")
    return SimpleNamespace(
        id=data["id"],
        title=data["title"],
        token=company_account.token,
        company_id=company_account.company_id,
    )


@pytest.fixture
def make_company(client):
    def _make(email: str, name: str, **overrides):
        data = register(client, "COMPANY", email=email)
        token = login(client, email)
        company = create_company(client, token, name, **overrides)
        return SimpleNamespace(
            token=token,
            user_id=data["user_id"],
            email=email,
            company_id=company["id"],
            name=company["name"],
        )

    return _make

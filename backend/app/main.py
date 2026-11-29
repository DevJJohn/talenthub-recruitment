"""FastAPI application entrypoint.

Run with:
    cd backend
    .venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
"""

from __future__ import annotations

import logging
import time
import uuid

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.config import settings
from app.core.errors import AppError
from app.core.responses import ok
from app.db.session import engine
from app.routers import (
    admin_companies,
    admin_dictionaries,
    admin_jobs,
    admin_users,
    applications_company,
    applications_seeker,
    auth,
    company,
    dictionaries,
    notifications,
    public_companies,
    public_jobs,
    seeker,
)

logging.basicConfig(
    level=getattr(logging, settings.log_level, logging.INFO),
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger("recruitment.api")

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="MVP v1.3 backend: accounts, resumes, companies, jobs, applications, notifications, admin.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID"],
)


# ---------------------------------------------------------------------------
# Unified error responses
# ---------------------------------------------------------------------------


def _error_response(status_code: int, message: str, *, data=None, code: int | None = None):
    return JSONResponse(
        status_code=status_code,
        content={
            "code": status_code if code is None else code,
            "message": message,
            "data": data,
        },
    )


@app.exception_handler(AppError)
async def app_error_handler(_: Request, exc: AppError):
    return _error_response(exc.status_code, exc.message, data=exc.data, code=exc.code)


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(_: Request, exc: StarletteHTTPException):
    message = exc.detail if isinstance(exc.detail, str) else "Request failed"
    return _error_response(exc.status_code, message)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_: Request, exc: RequestValidationError):
    errors = []
    for error in exc.errors():
        location = ".".join(str(part) for part in error.get("loc", ()))
        errors.append(
            {
                "field": location,
                "message": error.get("msg", "Invalid value"),
                "type": error.get("type", "value_error"),
            }
        )
    message = errors[0]["message"] if errors else "Validation failed"
    return _error_response(422, message, data={"errors": errors})


@app.exception_handler(IntegrityError)
async def integrity_error_handler(_: Request, exc: IntegrityError):
    logger.warning("database integrity error: %s", exc.orig)
    return _error_response(409, "Data conflict: a unique or foreign key constraint was violated")


@app.exception_handler(Exception)
async def unhandled_exception_handler(_: Request, exc: Exception):
    logger.exception("unhandled error: %s", exc)
    return _error_response(500, "Internal server error")


# ---------------------------------------------------------------------------
# Request logging / request id
# ---------------------------------------------------------------------------


@app.middleware("http")
async def request_logging_middleware(request: Request, call_next):
    request_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:12]
    started = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - started) * 1000
    response.headers["X-Request-ID"] = request_id
    logger.info(
        "%s %s -> %s %.1fms request_id=%s",
        request.method,
        request.url.path,
        response.status_code,
        elapsed_ms,
        request_id,
    )
    return response


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

api = settings.api_prefix

app.include_router(auth.router, prefix=api)
app.include_router(dictionaries.router, prefix=api)
app.include_router(public_companies.router, prefix=api)
app.include_router(public_jobs.router, prefix=api)
app.include_router(seeker.router, prefix=api)
app.include_router(company.router, prefix=api)
app.include_router(applications_seeker.router, prefix=api)
app.include_router(applications_company.router, prefix=api)
app.include_router(notifications.router, prefix=api)
app.include_router(admin_users.router, prefix=api)
app.include_router(admin_companies.router, prefix=api)
app.include_router(admin_jobs.router, prefix=api)
app.include_router(admin_dictionaries.router, prefix=api)


@app.get(f"{api}/health", tags=["public"])
def health():
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))
    return ok(
        {
            "status": "ok",
            "environment": settings.environment,
            "database": "connected",
        }
    )

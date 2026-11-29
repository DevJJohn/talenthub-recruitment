"""Application-level errors with a single unified JSON representation."""

from __future__ import annotations

from typing import Any


class AppError(Exception):
    """An expected API error.

    ``code`` defaults to the HTTP status code. The global exception handlers in
    ``app.main`` turn this into ``{code, message, data}``.
    """

    def __init__(
        self,
        status_code: int,
        message: str,
        *,
        code: int | None = None,
        data: Any = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message
        self.code = status_code if code is None else code
        self.data = data


def bad_request(message: str = "Bad request", data: Any = None) -> AppError:
    return AppError(400, message, data=data)


def unauthorized(message: str = "Unauthorized") -> AppError:
    return AppError(401, message)


def forbidden(message: str = "You do not have permission to perform this action") -> AppError:
    return AppError(403, message)


def not_found(message: str = "Resource not found") -> AppError:
    return AppError(404, message)


def conflict(message: str = "Resource already exists") -> AppError:
    return AppError(409, message)


def validation_error(message: str = "Business validation failed", data: Any = None) -> AppError:
    return AppError(422, message, data=data)

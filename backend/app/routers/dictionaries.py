"""Public dictionary endpoint."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.enums import (
    COMPANY_SIZES,
    EDUCATION_LEVELS,
    EXPERIENCE_LEVELS,
    JOB_TYPES,
)
from app.core.responses import ok
from app.db.session import get_db
from app.services.dictionaries import public_dictionaries

router = APIRouter(tags=["public"])


@router.get("/dictionaries")
def get_dictionaries(db: Session = Depends(get_db)):
    data = public_dictionaries(db)
    data.update(
        {
            "job_types": list(JOB_TYPES),
            "experience_levels": list(EXPERIENCE_LEVELS),
            "education_levels": list(EDUCATION_LEVELS),
            "company_sizes": list(COMPANY_SIZES),
        }
    )
    return ok(data)

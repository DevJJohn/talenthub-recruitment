"""Enum value lists mirroring the PostgreSQL enum types in db/schema.sql."""

from __future__ import annotations

from typing import Final

USER_ROLES: Final[tuple[str, ...]] = ("SEEKER", "COMPANY", "ADMIN")
USER_STATUSES: Final[tuple[str, ...]] = ("ACTIVE", "DISABLED")
COMPANY_STATUSES: Final[tuple[str, ...]] = ("ACTIVE", "DISABLED")
JOB_STATUSES: Final[tuple[str, ...]] = ("PUBLISHED", "CLOSED", "REMOVED")
JOB_TYPES: Final[tuple[str, ...]] = ("FULL_TIME", "PART_TIME", "INTERNSHIP", "CONTRACT")
EXPERIENCE_LEVELS: Final[tuple[str, ...]] = (
    "ANY",
    "FRESH_GRAD",
    "LT_1",
    "Y1_3",
    "Y3_5",
    "Y5_10",
    "GT_10",
)
EDUCATION_LEVELS: Final[tuple[str, ...]] = ("ANY", "COLLEGE", "BACHELOR", "MASTER", "PHD")
COMPANY_SIZES: Final[tuple[str, ...]] = ("LT_20", "S20_99", "S100_499", "S500_999", "S1000_PLUS")
APPLICATION_STATUSES: Final[tuple[str, ...]] = ("SUBMITTED", "VIEWED", "PASSED", "REJECTED")
NOTIFICATION_TYPES: Final[tuple[str, ...]] = (
    "APPLICATION_RECEIVED",
    "APPLICATION_STATUS_CHANGED",
)

JOB_TYPE_LABELS: Final[dict[str, str]] = {
    "FULL_TIME": "全职",
    "PART_TIME": "兼职",
    "INTERNSHIP": "实习",
    "CONTRACT": "合同制",
}

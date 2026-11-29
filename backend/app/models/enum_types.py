"""SQLAlchemy mirrors of the PostgreSQL enum types from db/schema.sql.

``create_type=False`` is essential: the DDL owns these types, and the app never
calls ``create_all``. Mapping them natively (rather than as VARCHAR) also makes
pg8000 parameter binding work correctly against enum columns.
"""

from __future__ import annotations

from sqlalchemy.dialects.postgresql import ENUM

UserRoleEnum = ENUM("SEEKER", "COMPANY", "ADMIN", name="user_role", create_type=False)
UserStatusEnum = ENUM("ACTIVE", "DISABLED", name="user_status", create_type=False)
CompanyStatusEnum = ENUM("ACTIVE", "DISABLED", name="company_status", create_type=False)
JobStatusEnum = ENUM(
    "PUBLISHED", "CLOSED", "REMOVED", name="job_status", create_type=False
)
JobTypeEnum = ENUM(
    "FULL_TIME", "PART_TIME", "INTERNSHIP", "CONTRACT", name="job_type", create_type=False
)
ExperienceLevelEnum = ENUM(
    "ANY",
    "FRESH_GRAD",
    "LT_1",
    "Y1_3",
    "Y3_5",
    "Y5_10",
    "GT_10",
    name="experience_level",
    create_type=False,
)
EducationLevelEnum = ENUM(
    "ANY", "COLLEGE", "BACHELOR", "MASTER", "PHD", name="education_level", create_type=False
)
CompanySizeEnum = ENUM(
    "LT_20",
    "S20_99",
    "S100_499",
    "S500_999",
    "S1000_PLUS",
    name="company_size",
    create_type=False,
)
ApplicationStatusEnum = ENUM(
    "SUBMITTED", "VIEWED", "PASSED", "REJECTED", name="application_status", create_type=False
)
NotificationTypeEnum = ENUM(
    "APPLICATION_RECEIVED",
    "APPLICATION_STATUS_CHANGED",
    name="notification_type",
    create_type=False,
)

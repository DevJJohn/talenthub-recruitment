"""Literal types for enum-like request fields (validated by Pydantic)."""

from __future__ import annotations

from typing import Literal

RegisterRole = Literal["SEEKER", "COMPANY"]
UserRole = Literal["SEEKER", "COMPANY", "ADMIN"]
AccountStatus = Literal["ACTIVE", "DISABLED"]
CompanyStatus = Literal["ACTIVE", "DISABLED"]
JobStatus = Literal["PUBLISHED", "CLOSED", "REMOVED"]
JobType = Literal["FULL_TIME", "PART_TIME", "INTERNSHIP", "CONTRACT"]
ExperienceLevel = Literal["ANY", "FRESH_GRAD", "LT_1", "Y1_3", "Y3_5", "Y5_10", "GT_10"]
EducationLevel = Literal["ANY", "COLLEGE", "BACHELOR", "MASTER", "PHD"]
CompanySize = Literal["LT_20", "S20_99", "S100_499", "S500_999", "S1000_PLUS"]
ApplicationStatus = Literal["SUBMITTED", "VIEWED", "PASSED", "REJECTED"]
ReviewStatus = Literal["PASSED", "REJECTED"]
JobSort = Literal["latest", "salary_desc"]

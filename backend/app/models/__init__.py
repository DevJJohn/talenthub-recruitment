"""Import all ORM models so the mapper registry is complete."""

from app.models.application import Application, ApplicationStatusHistory
from app.models.company import Company
from app.models.dictionary import City, Industry, Skill
from app.models.job import Job
from app.models.notification import Notification
from app.models.seeker import SeekerEducation, SeekerExperience, SeekerProfile, SeekerSkill
from app.models.user import UserAccount

__all__ = [
    "Application",
    "ApplicationStatusHistory",
    "City",
    "Company",
    "Industry",
    "Job",
    "Notification",
    "SeekerEducation",
    "SeekerExperience",
    "SeekerProfile",
    "SeekerSkill",
    "Skill",
    "UserAccount",
]

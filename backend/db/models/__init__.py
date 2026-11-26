"""Re-export de tous les modèles pour que Alembic et session.py les détectent."""
from db.models.user import User
from db.models.lead import Lead, LeadTag
from db.models.lead_status_event import LeadStatusEvent
from db.models.lead_appointment import LeadAppointment
from db.models.tag import Tag
from db.models.category import Category
from db.models.email_campaign import EmailCampaign, EmailSend
from db.models.scrape_job import ScrapeJob
from db.models.ai_analysis import AiAnalysis
from db.models.task import Task
from db.models.member_classement import MemberClassementActivityLog, MemberLeadClassification
from db.models.user_performance import PrometteurProductivityEvent, UserPerformance
from db.models.sales_script import SalesScript

__all__ = [
    "User",
    "Lead",
    "LeadTag",
    "LeadStatusEvent",
    "LeadAppointment",
    "Tag",
    "Category",
    "EmailCampaign",
    "EmailSend",
    "ScrapeJob",
    "AiAnalysis",
    "Task",
    "MemberLeadClassification",
    "MemberClassementActivityLog",
    "UserPerformance",
    "PrometteurProductivityEvent",
    "SalesScript",
]

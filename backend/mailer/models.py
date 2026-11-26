"""
Module: mailer/models
Description: Enums et dataclasses pour le système email (CampaignStatus, SendResult, BounceRecord).
"""
from __future__ import annotations
from dataclasses import dataclass
from datetime import datetime
from enum import Enum


class CampaignStatus(str, Enum):
    DRAFT = "draft"
    SCHEDULED = "scheduled"
    RUNNING = "running"
    PAUSED = "paused"
    DONE = "done"
    ERROR = "error"


@dataclass
class SendResult:
    success: bool
    sent_at: datetime | None = None
    error: str | None = None


@dataclass
class BounceRecord:
    email: str
    campaign_id: int
    reason: str
    received_at: datetime

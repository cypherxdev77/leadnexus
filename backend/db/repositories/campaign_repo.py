"""
Module: db/repositories/campaign_repo
Description: CRUD async pour les campagnes email et les envois individuels.
"""
from datetime import datetime
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from db.models.email_campaign import EmailCampaign, EmailSend
from db.base import utcnow
from dataclasses import dataclass, field


@dataclass
class CampaignCreate:
    name: str
    subject: str
    body_template: str
    mode: str = "template"
    filter_query: dict = field(default_factory=dict)
    scheduled_at: datetime | None = None


@dataclass
class CampaignUpdate:
    name: str | None = None
    subject: str | None = None
    body_template: str | None = None
    filter_query: dict | None = None
    scheduled_at: datetime | None = None
    status: str | None = None
    total_recipients: int | None = None
    sent_count: int | None = None
    error_count: int | None = None


@dataclass
class SendCreate:
    campaign_id: int
    lead_id: int | None
    email_address: str


async def create_campaign(db: AsyncSession, data: CampaignCreate) -> EmailCampaign:
    campaign = EmailCampaign(
        name=data.name, subject=data.subject, body_template=data.body_template,
        mode=data.mode, filter_query=data.filter_query, scheduled_at=data.scheduled_at,
    )
    db.add(campaign)
    await db.flush()
    return campaign


async def get_campaign(db: AsyncSession, campaign_id: int) -> EmailCampaign | None:
    return await db.get(EmailCampaign, campaign_id)


async def get_campaigns(db: AsyncSession, skip: int = 0, limit: int = 100) -> list[EmailCampaign]:
    result = await db.execute(
        select(EmailCampaign).order_by(EmailCampaign.created_at.desc()).offset(skip).limit(limit)
    )
    return list(result.scalars().all())


async def update_campaign(db: AsyncSession, campaign_id: int, data: CampaignUpdate) -> EmailCampaign | None:
    c = await db.get(EmailCampaign, campaign_id)
    if not c:
        return None
    for k, v in data.__dict__.items():
        if v is not None:
            setattr(c, k, v)
    c.updated_at = utcnow()
    await db.flush()
    return c


async def delete_campaign(db: AsyncSession, campaign_id: int) -> bool:
    c = await db.get(EmailCampaign, campaign_id)
    if not c:
        return False
    await db.delete(c)
    return True


async def create_send(db: AsyncSession, data: SendCreate) -> EmailSend:
    send = EmailSend(
        campaign_id=data.campaign_id, lead_id=data.lead_id,
        email_address=data.email_address,
    )
    db.add(send)
    await db.flush()
    return send


async def update_send_status(
    db: AsyncSession,
    send_id: int,
    status: str,
    error: str | None = None,
    sent_subject: str | None = None,
    sent_body: str | None = None,
) -> None:
    send = await db.get(EmailSend, send_id)
    if send:
        send.status = status
        if status == "sent":
            send.sent_at = utcnow()
        if error:
            send.error_message = error
        if sent_subject:
            send.sent_subject = sent_subject
        if sent_body:
            send.sent_body = sent_body
        await db.flush()


async def get_sends_for_campaign(db: AsyncSession, campaign_id: int) -> list[EmailSend]:
    result = await db.execute(
        select(EmailSend).where(EmailSend.campaign_id == campaign_id).order_by(EmailSend.id)
    )
    return list(result.scalars().all())

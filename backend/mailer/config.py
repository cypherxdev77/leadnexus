"""
Module: mailer/config
Description: Configuration SMTP pour ProtonMail. Lit les credentials depuis les Settings globaux.
"""
from __future__ import annotations
from pydantic import BaseModel
from app.config import get_settings


class EmailConfig(BaseModel):
    smtp_host: str
    smtp_port: int
    smtp_user: str
    smtp_password: str
    from_name: str
    from_email: str


def get_email_config() -> EmailConfig:
    s = get_settings()
    return EmailConfig(
        smtp_host=s.protonmail_smtp_host,
        smtp_port=s.protonmail_smtp_port,
        smtp_user=s.protonmail_smtp_user,
        smtp_password=s.protonmail_smtp_password,
        from_name=s.protonmail_from_name,
        from_email=s.protonmail_from_email,
    )

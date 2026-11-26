"""
Module: mailer/sender
Description: Envoi SMTP synchrone via smtplib, exécuté dans asyncio.to_thread.
             Compatible ProtonMail Bridge (STARTTLS port 587 ou SSL port 465).
"""
from __future__ import annotations
import asyncio
import logging
import re
import smtplib
from datetime import datetime, timezone
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from mailer.config import EmailConfig, get_email_config
from mailer.models import SendResult

logger = logging.getLogger("leadsqg.mailer.sender")


class EmailSender:
    """Envoie des emails via SMTP (ProtonMail Bridge compatible)."""

    def __init__(self, config: EmailConfig | None = None) -> None:
        self._config = config or get_email_config()

    def send_one(self, to: str, subject: str, body_html: str) -> SendResult:
        """Envoi synchrone. Utiliser send_one_async() depuis async code."""
        try:
            msg = MIMEMultipart("alternative")
            msg["Subject"] = subject
            msg["From"] = f"{self._config.from_name} <{self._config.from_email}>"
            msg["To"] = to
            msg.attach(MIMEText(_html_to_text(body_html), "plain", "utf-8"))
            msg.attach(MIMEText(body_html, "html", "utf-8"))

            if self._config.smtp_port == 465:
                with smtplib.SMTP_SSL(self._config.smtp_host, self._config.smtp_port) as server:
                    server.login(self._config.smtp_user, self._config.smtp_password)
                    server.sendmail(self._config.from_email, [to], msg.as_string())
            else:
                with smtplib.SMTP(self._config.smtp_host, self._config.smtp_port) as server:
                    server.ehlo()
                    server.starttls()
                    server.login(self._config.smtp_user, self._config.smtp_password)
                    server.sendmail(self._config.from_email, [to], msg.as_string())

            logger.info("Email sent to %s", to)
            return SendResult(success=True, sent_at=datetime.now(timezone.utc))
        except smtplib.SMTPException as exc:
            logger.error("SMTP error to %s: %s", to, exc)
            return SendResult(success=False, error=str(exc))
        except Exception as exc:
            logger.error("Unexpected error to %s: %s", to, exc)
            return SendResult(success=False, error=str(exc))

    async def send_one_async(self, to: str, subject: str, body_html: str) -> SendResult:
        return await asyncio.to_thread(self.send_one, to, subject, body_html)


def _html_to_text(html: str) -> str:
    text = re.sub(r"<br\s*/?>|<p[^>]*>", "\n", html, flags=re.IGNORECASE)
    return re.sub(r"<[^>]+>", "", text).strip()

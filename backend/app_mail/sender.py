"""
Module: email/sender
Description: Envoi SMTP synchrone (smtplib) lancé dans un thread executor
             pour ne pas bloquer l'event loop asyncio.
             Compatible ProtonMail Bridge (SMTP local port 1025 ou STARTTLS 587).
"""
from __future__ import annotations
import asyncio
import logging
import smtplib
from datetime import datetime, timezone

from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from .config import EmailConfig, get_email_config
from .models import SendResult

logger = logging.getLogger("leadsqg.app_mail.sender")


class EmailSender:
    """Envoi SMTP via ProtonMail Bridge ou SMTP standard."""

    def __init__(self, config: EmailConfig | None = None) -> None:
        self._config = config or get_email_config()

    def send_one(self, to: str, subject: str, body_html: str) -> SendResult:
        """Envoi synchrone. À appeler via send_one_async()."""
        try:
            msg = MIMEMultipart("alternative")
            msg["Subject"] = subject
            msg["From"] = f"{self._config.from_name} <{self._config.from_email}>"
            msg["To"] = to

            text_part = MIMEText(_html_to_text(body_html), "plain", "utf-8")
            html_part = MIMEText(body_html, "html", "utf-8")
            msg.attach(text_part)
            msg.attach(html_part)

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
            logger.error("SMTP error sending to %s: %s", to, exc)
            return SendResult(success=False, error=str(exc))
        except Exception as exc:
            logger.error("Unexpected error sending to %s: %s", to, exc)
            return SendResult(success=False, error=str(exc))

    async def send_one_async(self, to: str, subject: str, body_html: str) -> SendResult:
        """Version async (délègue à un thread executor)."""
        return await asyncio.to_thread(self.send_one, to, subject, body_html)


def _html_to_text(html: str) -> str:
    """Conversion HTML → texte brut (fallback)."""
    import re
    text = re.sub(r"<br\s*/?>|<p[^>]*>", "\n", html, flags=re.IGNORECASE)
    text = re.sub(r"<[^>]+>", "", text)
    return text.strip()

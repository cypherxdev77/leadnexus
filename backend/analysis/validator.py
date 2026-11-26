"""
Module: analysis/validator
Description: Validation des données brutes. Un lead invalide est rejeté
             avant toute persistance en DB.
"""
from __future__ import annotations
import re
from dataclasses import dataclass, field
from scraping.models import RawLeadData

EMAIL_BASIC = re.compile(r"^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,10}$")


@dataclass
class ValidationResult:
    is_valid: bool
    errors: list[str] = field(default_factory=list)


def validate_lead(data: RawLeadData) -> ValidationResult:
    errors: list[str] = []

    if not data.url:
        errors.append("URL manquante")

    if data.error:
        errors.append(f"Erreur scraping: {data.error}")
        return ValidationResult(is_valid=False, errors=errors)

    if data.final_url is None and not data.url:
        errors.append("URL finale inaccessible")

    valid_emails = [e for e in data.emails if _is_valid_email(e)]
    has_content = bool(valid_emails or data.company_name or data.phones)

    if not has_content:
        errors.append("Aucun email, téléphone ou nom d'entreprise détecté")

    if data.emails and not valid_emails:
        errors.append("Emails détectés mais aucun ne respecte le format RFC 5322")

    return ValidationResult(is_valid=len(errors) == 0, errors=errors)


def _is_valid_email(email: str) -> bool:
    return bool(EMAIL_BASIC.match(email.strip()))

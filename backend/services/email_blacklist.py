"""
Module: services/email_blacklist
Description: Filtrage des emails inutilisables pour la prospection.
             Deux niveaux :
               1. Filtre statique rapide (domaines, patterns, mots-clés)
               2. Évaluation IA facultative via llama-3.1-8b-instant
"""
from __future__ import annotations

import re
import logging
from dataclasses import dataclass

logger = logging.getLogger("leadsqg.ai.email")

# ── Domaines/hôtes blacklistés ────────────────────────────────────────────────
# Domaines techniques, fictifs, plateformes SaaS génériques, robots, etc.

BLACKLISTED_DOMAINS: frozenset[str] = frozenset({
    # Plateformes CMS / SaaS (emails générés automatiquement)
    "wixpress.com", "sentry.wixpress.com", "wix.com",
    "squarespace.com", "shopify.com", "shopify-email.com",
    "wordpress.com", "automattic.com",
    "webflow.com", "weebly.com", "jimdo.com",
    # Domaines exemples / fictifs
    "example.com", "exemple.com", "exemple.fr", "test.com", "test.fr",
    "domain.com", "yourdomain.com", "votredomaine.com", "votrenom.com",
    "monsite.com", "monentreprise.com",
    "email.com", "mail.com",
    # Placeholders courants
    "noreply.com", "no-reply.com", "donotreply.com",
    # Robots / crawlers
    "googlebot.com", "bingbot.com", "yahoo.com",
    # Jetables connus
    "mailinator.com", "guerrillamail.com", "tempmail.com",
    "throwam.com", "10minutemail.com", "yopmail.com",
    "trashmail.com", "sharklasers.com", "guerrillamailblock.com",
    "grr.la", "guerrillamail.info", "spam4.me",
    "dispostable.com", "mailnull.com", "spoofmail.de",
    # Hébergeurs / infrastructure (pas de vrai destinataire)
    "amazonaws.com", "cloudflare.com", "fastly.com",
    "akamai.com", "cdn.com",
    # Sentry / monitoring
    "sentry.io", "sentry-cdn.com",
})

# ── Préfixes locaux suspects ──────────────────────────────────────────────────
BLACKLISTED_LOCAL_PARTS: frozenset[str] = frozenset({
    "noreply", "no-reply", "no_reply", "donotreply", "do-not-reply",
    "mailer-daemon", "postmaster", "abuse", "spam", "bounce",
    "webmaster", "hostmaster", "robot", "bot", "auto",
    "automailer", "news", "newsletter", "notify", "notification",
    "notifications", "info@info", "test", "demo", "example",
    "admin@admin", "support@support", "root", "devnull",
    "null", "void", "invalid", "unknown",
    # Placeholders courants
    "john.doe", "jane.doe", "prenom.nom", "votre.email",
    "user@example", "user@test", "email@email",
})

# ── Patterns regex suspects ───────────────────────────────────────────────────
_SUSPICIOUS_PATTERNS: list[re.Pattern[str]] = [
    re.compile(r"^(noreply|no-reply|no_reply|donotreply)", re.IGNORECASE),
    re.compile(r"^(test|demo|exemple|example)\d*@", re.IGNORECASE),
    re.compile(r"@(test|demo|example|exemple|placeholder)\.", re.IGNORECASE),
    re.compile(r"\b(john\.?doe|jane\.?doe|first\.?last|prenom\.?nom)\b", re.IGNORECASE),
    re.compile(r"^[a-z]@[a-z]+\.[a-z]{2,4}$", re.IGNORECASE),  # trop court : a@b.fr
]


@dataclass
class EmailCheckResult:
    valid: bool
    reason: str = ""


def check_email_static(email: str) -> EmailCheckResult:
    """
    Vérification statique rapide (sans API).
    Retourne valid=False + reason si l'email est blacklisté ou suspect.
    """
    if not email or "@" not in email:
        return EmailCheckResult(False, "Email vide ou malformé")

    email = email.strip().lower()
    local, _, domain = email.partition("@")

    if not local or not domain or "." not in domain:
        return EmailCheckResult(False, "Format d'email invalide")

    # Domaine blacklisté
    if domain in BLACKLISTED_DOMAINS:
        return EmailCheckResult(False, f"Domaine blacklisté : {domain}")

    # Sous-domaine d'un domaine blacklisté (ex: sentry.wixpress.com)
    for bd in BLACKLISTED_DOMAINS:
        if domain.endswith("." + bd):
            return EmailCheckResult(False, f"Sous-domaine blacklisté : {domain} ({bd})")

    # Partie locale blacklistée
    if local in BLACKLISTED_LOCAL_PARTS:
        return EmailCheckResult(False, f"Adresse générique/robot : {local}@…")

    # Patterns regex
    for pattern in _SUSPICIOUS_PATTERNS:
        if pattern.search(email):
            return EmailCheckResult(False, f"Pattern suspect : {pattern.pattern}")

    return EmailCheckResult(True)


async def check_email_with_ai(email: str, company: str, url: str, client: object, model: str) -> EmailCheckResult:
    """
    Demande à l'IA (llama-3.1-8b-instant) si l'email semble être
    un vrai email de contact professionnel utilisable pour la prospection.
    Utilisé uniquement si le filtre statique a passé.
    """
    from groq import AsyncGroq  # import local pour éviter la circularité
    assert isinstance(client, AsyncGroq)

    prompt = f"""Tu es un expert en prospection B2B.

Email à évaluer : {email}
Entreprise : {company or "Inconnue"}
Site web : {url}

Cet email est-il un email de contact professionnel réel et approprié pour envoyer un email de prospection commercial ? (pas un robot, pas un noreply, pas une adresse fictive, pas un email de monitoring)

Réponds uniquement en JSON :
{{
  "valid": true,
  "reason": ""
}}
ou
{{
  "valid": false,
  "reason": "raison courte en français"
}}"""

    try:
        resp = await client.chat.completions.create(  # type: ignore[attr-defined]
            model=model,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.1,
            max_tokens=100,
        )
        raw = (resp.choices[0].message.content or "").strip()
        # Extraire JSON
        start = raw.find("{")
        end = raw.rfind("}") + 1
        if start >= 0 and end > start:
            import json
            data = json.loads(raw[start:end])
            valid = bool(data.get("valid", True))
            reason = (data.get("reason") or "").strip()
            if not valid and not reason:
                reason = "Email jugé inadapté par l'IA"
            return EmailCheckResult(valid, reason)
    except Exception as exc:
        logger.warning("Échec évaluation IA de l'email %s : %s", email, exc)

    # En cas d'erreur → on laisse passer (fail open)
    return EmailCheckResult(True, "")


async def evaluate_email(
    email: str,
    company: str,
    url: str,
    use_ai: bool = True,
    ai_client: object | None = None,
    ai_model: str = "llama-3.1-8b-instant",
) -> EmailCheckResult:
    """
    Point d'entrée unique :
      1. Filtre statique (toujours)
      2. Si statique OK + use_ai=True : évaluation IA
    """
    result = check_email_static(email)
    if not result.valid:
        logger.info("Email blacklisté [statique] %s — %s", email, result.reason)
        return result

    if use_ai and ai_client is not None:
        result = await check_email_with_ai(email, company, url, ai_client, ai_model)
        if not result.valid:
            logger.info("Email rejeté [IA] %s — %s", email, result.reason)

    return result

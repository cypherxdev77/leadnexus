"""
Module: services/ai_draft
Description: Récupération propre du brouillon email IA pour un lead.
             Utilisé par le campaign runner pour la prospection massive.
"""
from __future__ import annotations

import html as _html_lib
import json
import re

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from db.models.ai_analysis import AiAnalysis


def _extract_body_display(raw: str | None) -> str:
    """
    Retourne le corps email affichable.
    Si raw est un JSON (anciennes analyses mal stockées), en extrait le champ body.
    """
    if not raw or not raw.strip():
        return ""
    text = raw.strip()
    # Déjà du texte brut
    if not text.startswith("{"):
        return text
    # Tenter JSON
    if '"body"' in text or "'body'" in text:
        try:
            # Trouver le premier { équilibré
            start = text.find("{")
            depth = 0
            end = -1
            for i, c in enumerate(text[start:], start):
                if c == "{":
                    depth += 1
                elif c == "}":
                    depth -= 1
                    if depth == 0:
                        end = i + 1
                        break
            if end > start:
                data = json.loads(text[start:end])
                body = data.get("body") or data.get("body_text")
                if isinstance(body, str) and body.strip():
                    return body.strip().replace("\\n", "\n")
        except (json.JSONDecodeError, TypeError):
            pass
        # Fallback regex
        m = re.search(r'"body"\s*:\s*"((?:[^"\\]|\\.)*)"', text, re.DOTALL)
        if m:
            return m.group(1).replace("\\n", "\n").replace('\\"', '"')
    return text


def _plain_text_to_html(text: str) -> str:
    """
    Convertit un corps d'email en texte brut (avec sauts de ligne \\n) en HTML valide.
    Double \\n → paragraphe, simple \\n → <br/>.
    Préserve les lignes vides entre les blocs.
    """
    escaped = _html_lib.escape(text, quote=False)
    paragraphs = escaped.split("\n\n")
    parts: list[str] = []
    for para in paragraphs:
        lines = para.replace("\n", "<br/>\n")
        parts.append(f"<p>{lines}</p>")
    return "\n".join(parts)


async def get_draft_for_lead(db: AsyncSession, lead_id: int) -> tuple[str, str] | None:
    """
    Retourne (subject, body_html) pour la prospection si une analyse IA valide existe.
    Sinon None. Gère les email_body stockés en JSON et convertit le plain-text en HTML.
    """
    result = await db.execute(select(AiAnalysis).where(AiAnalysis.lead_id == lead_id))
    analysis = result.scalar_one_or_none()
    if not analysis:
        return None
    if analysis.status != "done" or analysis.email_skipped:
        return None
    subject = (analysis.email_subject or "").strip()
    body_text = _extract_body_display(analysis.email_body)
    if not subject or not body_text or len(body_text) < 20:
        return None
    # Convertir en HTML si le corps ne contient pas déjà de balises HTML
    if "<" not in body_text:
        body_html = _plain_text_to_html(body_text)
    else:
        body_html = body_text
    return (subject, body_html)

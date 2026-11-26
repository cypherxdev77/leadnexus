"""
Module: services/ai_service
Description: Service d'analyse IA des leads via Groq.
             - Un seul appel chat/completions par lead en nominal (JSON : synthèse + issues + sujet + corps) ;
               repli sans response_format si besoin (2 appels max).
             - Filtre email : statique par défaut ; option Groq (ai_validate_email_with_groq) pour un 2e appel.
             Chaque analyse est stockée dans ai_analyses et le job batch
             est géré avec un état partagé en mémoire.
"""
from __future__ import annotations

import asyncio
import json
import logging
import re
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

from groq import AsyncGroq, AuthenticationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from db.base import utcnow
from db.models.ai_analysis import AiAnalysis
from db.models.lead import Lead
from services.email_blacklist import evaluate_email

logger = logging.getLogger("leadsqg.ai")


def normalize_synthesis_for_display(s: str | None) -> str | None:
    """
    Extrait le texte lisible si le champ contient par erreur tout l'objet JSON
    (ex. '{"synthesis":"Le site...","issues":[...') au lieu du seul paragraphe.
    """
    if not s:
        return s
    text = s.strip()
    if not text.startswith("{"):
        return text
    if '"synthesis"' not in text:
        return s
    try:
        data = json.loads(text)
        if isinstance(data, dict):
            inner = data.get("synthesis")
            if isinstance(inner, str) and inner.strip():
                return inner.strip()
    except json.JSONDecodeError:
        pass
    # JSON tronqué : extraire la valeur string de "synthesis"
    m = re.search(r'"synthesis"\s*:\s*"((?:[^"\\]|\\.)*)"', text, re.DOTALL)
    if m:
        return (
            m.group(1)
            .replace("\\n", "\n")
            .replace("\\r", "")
            .replace('\\"', '"')
            .replace("\\\\", "\\")
            .strip()
        )
    return text


# Corps d'email considéré comme exploitable (évite les réponses vides / une ligne)
# 20 : petits modèles / JSON compact peuvent rester juste au-dessus de l'ancien seuil 25
_MIN_EMAIL_BODY_LEN = 20

# Fragment caractéristique du template email quand l'API ne renvoie pas de JSON valide
# (utilisé par les tests live pour détecter le fallback — garder aligné avec le corps généré ci-dessous).
EMAIL_FALLBACK_DETECTION_SNIPPET = (
    "Nous avons un aperçu de votre présence en ligne et serions heureux d'échanger quelques minutes"
)


def _normalize_email_body_newlines(body: str) -> str:
    """
    Remplace les littéraux « \\n » (deux caractères) par de vrais retours à la ligne.
    Certains modèles les injectent dans la chaîne JSON au lieu d'échapper correctement \\n.
    """
    if not body:
        return body
    if "\\n" not in body and "\\r" not in body:
        return body
    return body.replace("\\r\\n", "\n").replace("\\n", "\n").replace("\\r", "\n")


# ── Groq Structured Outputs (JSON Schema) ───────────────────────────────────
# Voir : https://console.groq.com/docs/structured-outputs
# strict: true → JSON garanti conforme au schéma (modèles compatibles, ex. gpt-oss-20b)


def _response_format_lead_synthesis(*, strict: bool) -> dict[str, Any]:
    # Schéma minimal (sans description FR) : certaines versions de l'API Groq renvoient
    # json_validate_failed si le schéma est trop riche ou mal validé côté serveur.
    return {
        "type": "json_schema",
        "json_schema": {
            "name": "lead_synthesis",
            "strict": strict,
            "schema": {
                "type": "object",
                "properties": {
                    "synthesis": {"type": "string"},
                    "issues": {"type": "array", "items": {"type": "string"}},
                },
                "required": ["synthesis", "issues"],
                "additionalProperties": False,
            },
        },
    }


def _response_format_prospecting_email(*, strict: bool) -> dict[str, Any]:
    return {
        "type": "json_schema",
        "json_schema": {
            "name": "prospecting_email",
            "strict": strict,
            "schema": {
                "type": "object",
                "properties": {
                    "subject": {"type": "string"},
                    "body": {"type": "string"},
                },
                "required": ["subject", "body"],
                "additionalProperties": False,
            },
        },
    }


async def _groq_chat_text(
    client: AsyncGroq,
    *,
    model: str,
    messages: list[dict[str, str]],
    temperature: float,
    max_tokens: int,
    response_format: dict[str, Any] | None,
) -> str:
    kwargs: dict[str, Any] = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }
    if response_format is not None:
        kwargs["response_format"] = response_format
    resp = await client.chat.completions.create(**kwargs)
    return (resp.choices[0].message.content or "").strip()


# ── État global du job batch ──────────────────────────────────────────────────

@dataclass
class BatchJobState:
    running: bool = False
    total: int = 0
    processed: int = 0
    current_lead: str = ""
    errors: int = 0
    started_at: datetime | None = None
    finished_at: datetime | None = None
    cancelled: bool = False


_batch_state = BatchJobState()


def get_batch_state() -> dict[str, Any]:
    s = _batch_state
    return {
        "running": s.running,
        "total": s.total,
        "processed": s.processed,
        "current_lead": s.current_lead,
        "errors": s.errors,
        "cancelled": s.cancelled,
        "started_at": s.started_at.isoformat() if s.started_at else None,
        "finished_at": s.finished_at.isoformat() if s.finished_at else None,
    }


def cancel_batch() -> None:
    _batch_state.cancelled = True


# ── Helpers ───────────────────────────────────────────────────────────────────

def _extract_first_json_object(text: str) -> str | None:
    """Extrait le premier objet JSON (entre { et }) du texte. Gère les blocs ```json."""
    text = text.strip()
    # Enlever enveloppe markdown
    if "```" in text:
        for part in text.split("```"):
            part = part.strip()
            if part.lower().startswith("json"):
                part = part[4:].strip()
            if part.startswith("{"):
                candidate = _balance_braces(part)
                if candidate:
                    return candidate
    if text.startswith("{"):
        return _balance_braces(text)
    # Chercher un { quelque part
    start = text.find("{")
    if start >= 0:
        return _balance_braces(text[start:])
    return None


def _balance_braces(s: str) -> str | None:
    """Retourne la sous-chaîne du premier { au } équilibré."""
    depth = 0
    for i, c in enumerate(s):
        if c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0:
                return s[: i + 1]
    return None


def _parse_email_response(raw: str) -> dict[str, str] | None:
    """
    Parse la réponse email (JSON) et valide.
    Retourne {"subject": ..., "body": ...} ou None si invalide / corps vide / corps = JSON brut.
    """
    raw = raw.strip()
    if not raw:
        return None
    # Mode json_object Groq : réponse souvent = JSON pur sans préambule
    if raw.startswith("{"):
        try:
            data = json.loads(raw)
            subject = (data.get("subject") or "").strip()
            body = _normalize_email_body_newlines((data.get("body") or "").strip())
            if body and len(body) >= _MIN_EMAIL_BODY_LEN:
                if not (body.startswith("{") and ("subject" in body or "body" in body)):
                    if not subject:
                        subject = "Amélioration de votre site web"
                    return {"subject": subject, "body": body}
        except json.JSONDecodeError:
            pass

    json_str = _extract_first_json_object(raw)
    if not json_str:
        return None
    try:
        data = json.loads(json_str)
    except json.JSONDecodeError:
        return None
    subject = (data.get("subject") or "").strip()
    body = _normalize_email_body_newlines((data.get("body") or "").strip())
    # Rejeter si corps vide ou trop court
    if not body or len(body) < _MIN_EMAIL_BODY_LEN:
        return None
    # Rejeter si le "body" est en fait du JSON brut (le modèle a renvoyé mal formé)
    if body.startswith("{") and ("subject" in body or "body" in body):
        return None
    if not subject:
        subject = "Amélioration de votre site web"
    return {"subject": subject, "body": body}


def _lead_context(lead: Lead) -> str:
    """Construit un résumé textuel d'un lead pour le prompt."""
    notes = (lead.notes or "").strip()
    if len(notes) > 800:
        notes = notes[:800] + "…"
    social = lead.social_links or {}
    social_line = ", ".join(f"{k}: {v}" for k, v in list(social.items())[:6]) if social else "Aucun"
    lines = [
        f"ID lead (interne) : {lead.id}",
        f"Entreprise : {lead.company_name or 'Inconnue'}",
        f"URL : {lead.url}",
        f"URL finale (après redirections) : {lead.final_url or '—'}",
        f"Score qualité : {lead.quality_score:.1f}/10",
        f"Secteur : {lead.sector or 'Non détecté'}",
        f"Pays : {lead.country or 'Non détecté'}",
        f"Source / origine : {lead.source or '—'}",
        f"Description du site : {lead.meta_description or 'Aucune'}",
        f"Technologies détectées : {', '.join(lead.detected_tech) if lead.detected_tech else 'Aucune'}",
        f"Réseaux / liens : {social_line}",
        f"Email disponible : {'Oui' if lead.primary_email else 'Non'}",
        f"Téléphone disponible : {'Oui' if lead.primary_phone else 'Non'}",
        f"Adresse disponible : {'Oui' if lead.address else 'Non'}",
        f"Statut actuel : {lead.status}",
    ]
    if notes:
        lines.append(f"Notes internes : {notes}")
    return "\n".join(lines)


def _parse_synthesis_response(raw: str) -> tuple[str, list[str]]:
    """
    Extrait synthesis + issues depuis la réponse Groq.
    Tolère préambule, blocs ```json et JSON mal cadré (premier objet {…}).
    """
    raw = (raw or "").strip()
    if not raw:
        return "", []

    stripped = raw
    if stripped.startswith("```"):
        parts = stripped.split("```")
        if len(parts) >= 2:
            inner = parts[1].strip()
            if inner.lower().startswith("json"):
                inner = inner[4:].strip()
            stripped = inner

    json_str = _extract_first_json_object(stripped) or _extract_first_json_object(raw)
    if json_str:
        try:
            data = json.loads(json_str)
            synthesis = (data.get("synthesis") or "").strip()
            issues_raw = data.get("issues") or []
            if not isinstance(issues_raw, list):
                issues_raw = []
            issues = [str(x).strip() for x in issues_raw if str(x).strip()][:6]
            return synthesis, issues
        except json.JSONDecodeError:
            logger.warning("JSON synthèse invalide (extrait): %s…", json_str[:160])

    # Dernier essai : parse direct (ancien comportement sur JSON pur)
    try:
        data = json.loads(stripped)
        synthesis = (data.get("synthesis") or "").strip()
        issues_raw = data.get("issues") or []
        if not isinstance(issues_raw, list):
            issues_raw = []
        issues = [str(x).strip() for x in issues_raw if str(x).strip()][:6]
        return synthesis, issues
    except json.JSONDecodeError:
        pass

    logger.warning(
        "Impossible de parser la synthèse JSON — fallback texte brut, issues vides. Début réponse: %s…",
        raw[:200],
    )
    return raw, []


def _coerce_synthesis_from_raw(raw: str) -> tuple[str, list[str]]:
    """Après Structured Output ou json_object : JSON direct ; sinon parse tolérant."""
    raw = (raw or "").strip()
    if not raw:
        return "", []
    try:
        data = json.loads(raw)
        if isinstance(data, dict):
            synthesis = (data.get("synthesis") or "").strip()
            ir = data.get("issues") or []
            if isinstance(ir, list):
                issues = [str(x).strip() for x in ir if str(x).strip()][:6]
            else:
                issues = []
            return synthesis, issues
    except json.JSONDecodeError:
        pass
    return _parse_synthesis_response(raw)


def _coerce_email_from_raw(raw: str) -> dict[str, str] | None:
    """Après Structured Output : JSON garanti ; sinon parse tolérant."""
    raw = (raw or "").strip()
    if not raw:
        return None
    data: dict[str, Any] | None = None
    for candidate in (raw, _extract_first_json_object(raw) or ""):
        if not candidate:
            continue
        try:
            parsed = json.loads(candidate)
            if isinstance(parsed, dict):
                data = parsed
                break
        except json.JSONDecodeError:
            continue
    if isinstance(data, dict):
        subject = (data.get("subject") or data.get("objet") or data.get("sujet") or "").strip()
        body = _normalize_email_body_newlines(
            (data.get("body") or data.get("corps") or data.get("email_body") or "").strip()
        )
        # Seuil bas : certains modèles renvoient un corps court mais valide (structured output)
        if body and len(body) >= _MIN_EMAIL_BODY_LEN:
            if body.startswith("{") and ("subject" in body or "body" in body):
                return None
            if not subject:
                subject = "Amélioration de votre site web"
            return {"subject": subject, "body": body}
        if body:
            logger.warning(
                "Email JSON : corps trop court (%d car.) après parse — raw début: %s…",
                len(body),
                raw[:220],
            )
    return _parse_email_response(raw)


def _parse_full_analysis_json(raw: str) -> dict[str, Any] | None:
    """Extrait un dict JSON avec au minimum synthesis depuis la réponse modèle."""
    raw = (raw or "").strip()
    if not raw:
        return None
    for candidate in (raw, _extract_first_json_object(raw) or ""):
        if not candidate:
            continue
        try:
            data = json.loads(candidate)
            if isinstance(data, dict) and (
                "synthesis" in data or "subject" in data or "call_hooks" in data
            ):
                return data
        except json.JSONDecodeError:
            continue
    return None


def _extract_call_hooks(data: dict[str, Any]) -> list[str]:
    """4–5 phrases d'accroche pour appel (offre site web) depuis le JSON modèle."""
    ch = data.get("call_hooks") or data.get("accroches") or data.get("hooks")
    if not isinstance(ch, list):
        return []
    out = [str(x).strip() for x in ch if str(x).strip()]
    return out[:5]


def _coerce_full_analysis_from_raw(
    raw: str, *, email_skipped: bool
) -> tuple[str, list[str], dict[str, str] | None, list[str]]:
    """
    Parse la réponse combinée (synthesis, issues, subject, body, call_hooks).
    Si email_skipped : subject/body ignorés, retourne None pour l'email.
    """
    data = _parse_full_analysis_json(raw)
    if not data:
        return "", [], None, []
    synthesis = (data.get("synthesis") or "").strip()
    synthesis = normalize_synthesis_for_display(synthesis) or ""
    ir = data.get("issues") or []
    if isinstance(ir, list):
        issues = [str(x).strip() for x in ir if str(x).strip()][:6]
    else:
        issues = []
    hooks = _extract_call_hooks(data)
    if email_skipped:
        return synthesis, issues, None, hooks
    subject = (data.get("subject") or data.get("objet") or data.get("sujet") or "").strip()
    body = _normalize_email_body_newlines(
        (data.get("body") or data.get("corps") or data.get("email_body") or "").strip()
    )
    if body and len(body) >= _MIN_EMAIL_BODY_LEN:
        if body.startswith("{") and ("subject" in body or "body" in body):
            return synthesis, issues, None, hooks
        if not subject:
            subject = "Amélioration de votre site web"
        return synthesis, issues, {"subject": subject, "body": body}, hooks
    return synthesis, issues, None, hooks


# ── Core IA ───────────────────────────────────────────────────────────────────

async def analyze_lead_with_ai(lead: Lead) -> dict[str, Any]:
    """
    Analyse un lead avec Groq et retourne :
    - synthesis        : synthèse en 2-3 phrases
    - issues           : liste de problèmes identifiés (max 6)
    - call_hooks       : 4–5 accroches pour appel (orientation création / refonte site web uniquement)
    - email_subject    : sujet de l'email de prospection
    - email_body       : corps de l'email (texte brut, en français)
    - email_skipped    : bool — True si l'email a été jugé invalide
    - email_skip_reason: raison du skip
    """
    settings = get_settings()
    if not settings.groq_api_key:
        raise ValueError("GROQ_API_KEY non configurée.")

    client = AsyncGroq(api_key=settings.groq_api_key)
    context = _lead_context(lead)

    # ── Étape 0 : validation email (statique par défaut ; 2e appel Groq si ai_validate_email_with_groq) ──
    email_skipped = False
    email_skip_reason = ""

    if lead.primary_email:
        email_check = await evaluate_email(
            email=lead.primary_email,
            company=lead.company_name or "",
            url=lead.url,
            use_ai=settings.ai_validate_email_with_groq,
            ai_client=client,
            ai_model=settings.ai_model_fast,
        )
        if not email_check.valid:
            email_skipped = True
            email_skip_reason = email_check.reason

    company = lead.company_name or "votre entreprise"

    if email_skipped:
        email_instr = (
            'Pour l\'email : mets "subject" et "body" à "" (chaînes vides). '
            "Pas de prospection : adresse filtrée."
        )
    else:
        email_instr = """Pour l'email ("subject", "body") :
- Marketing B2B + CTA ; ton chaleureux ; zéro hypothèse sur le contenu du site (pas de pages, SEO, mobile, formulaires nommés).
- Objectifs business généraux, invitation à échanger ; pas d'audit à charge.
- Commence le corps par « Bonjour, » ; ~180 mots max ; signature exacte :
  Cordialement,
  L'équipe Code Nexus — https://codenexus.fr"""

    combined_prompt = f"""Tu es un expert marketing digital pour l'agence Code Nexus.
Les données ci-dessous viennent d'un scan automatisé (peuvent être incomplètes ou erronées).

Offre commerciale à respecter strictement : création ou refonte de site web, SEO de base, parcours visiteurs (formulaires, réservation en ligne sur le site du client si pertinent). Ne jamais proposer ni suggérer un assistant téléphonique, un chatbot vocal, un produit « IA au téléphone » ou tout service hors présence web / site internet.

Réponds par UN objet JSON avec les clés : "synthesis" (string), "issues" (array de strings), "subject" (string), "body" (string), "call_hooks" (array de strings).

- "synthesis" : 2 à 4 phrases nuancées sur la présence en ligne de cette entreprise ; pas de certitudes absolues.
- "issues" : au plus 6 pistes prudentes (« à explorer », « opportunité possible », etc.).
- "call_hooks" : exactement 4 ou 5 éléments. Chaque élément est une phrase courte et concrète (accroche pour ouvrir un appel de prospection téléphonique) menant vers une discussion sur le site web / la présence en ligne — jamais sur un autre type de produit. Basé sur les données du scan (secteur, URL, description, techno, pays, etc.). Ton professionnel et naturel ; zéro hypothèse sur des pages ou détails non mentionnés dans le contexte ; pas de flatterie vide.

Contexte :
{context}

Entreprise : {company}

{email_instr}
"""

    messages = [
        {
            "role": "system",
            "content": (
                "Tu réponds uniquement par un JSON valide avec les clés synthesis, issues, subject, body, call_hooks. "
                "Le champ synthesis doit contenir au moins une phrase (jamais vide). "
                "call_hooks : 4 ou 5 accroches pour appel commercial orientées création/refonte de site web — "
                "pas d'assistant téléphonique ni de produit hors site internet. "
                "Pas de markdown ni de texte hors du JSON."
            ),
        },
        {"role": "user", "content": combined_prompt},
    ]

    model = settings.ai_model_smart
    raw_out = ""
    synthesis = ""
    issues: list[str] = []
    parsed_email: dict[str, str] | None = None

    # Un seul appel nominal (sans response_format) : json_object/json_schema provoquent souvent
    # des 400 « json_validate_failed » sur le prompt combiné ; le parsing tolère la sortie.
    try:
        raw_out = await _groq_chat_text(
            client,
            model=model,
            messages=messages,
            temperature=0.55,
            max_tokens=1400,
            response_format=None,
        )
    except AuthenticationError:
        logger.error("Groq : clé API refusée (401) — vérifier GROQ_API_KEY dans backend/.env")
        raise

    synthesis, issues, parsed_email, call_hooks = _coerce_full_analysis_from_raw(
        raw_out, email_skipped=email_skipped
    )
    if not synthesis.strip() and raw_out:
        synthesis, issues = _coerce_synthesis_from_raw(raw_out)
    # Même JSON peut avoir une synthèse OK mais email non vu par _coerce_full (seuils, clés) :
    if not email_skipped and not parsed_email and raw_out:
        parsed_email = _coerce_email_from_raw(raw_out)
    if not synthesis.strip() and issues:
        synthesis = " ".join(issues[:3])[:900]
    if not synthesis.strip():
        synthesis = (
            "Présence en ligne à affiner selon les données disponibles ; "
            "pistes détaillées ci-dessous."
        )

    # Repli : 2e appel uniquement si l'email n'a pas été extrait du JSON combiné (sortie non-JSON, clés manquantes…)
    if not email_skipped and not parsed_email:
        try:
            logger.warning(
                "Email non extrait du 1er appel — 2e appel Groq (sujet + corps seuls) lead #%s",
                getattr(lead, "id", "?"),
            )
            mini_raw = await _groq_chat_text(
                client,
                model=model,
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "Réponds uniquement par un JSON avec les clés subject et body (chaînes). "
                            "Email de prospection en français, zéro hypothèse sur le site, CTA, "
                            "signature finale : Cordialement, puis L'équipe Code Nexus — https://codenexus.fr"
                        ),
                    },
                    {
                        "role": "user",
                        "content": (
                            f"Entreprise : {company}\n\nContexte scan :\n{context[:2500]}\n\n"
                            "Rédige subject + body (corps avec \\n pour les sauts de ligne)."
                        ),
                    },
                ],
                temperature=0.5,
                max_tokens=650,
                response_format=None,
            )
            parsed_email = _coerce_email_from_raw(mini_raw)
        except AuthenticationError:
            raise
        except Exception as exc:
            logger.warning("2e appel email lead #%s : %s", getattr(lead, "id", "?"), exc)

    if not email_skipped and not parsed_email:
        logger.warning(
            "Email IA : utilisation du fallback template pour lead #%s — vérifier modèle Groq / quotas.",
            getattr(lead, "id", "?"),
        )
        body_parts = [
            "Bonjour,", "",
            f"{EMAIL_FALLBACK_DETECTION_SNIPPET} "
            "avec vous sur vos objectifs (visibilité, parcours visiteurs, conversion).",
            "",
            "Rien d'engageant pour un premier contact : nous pouvons vous proposer un court rendez-vous découverte "
            "ou un échange exploratoire adapté à votre activité.",
            "", "Cordialement,", "L'équipe Code Nexus — https://codenexus.fr",
        ]
        company_fb = (lead.company_name or "").strip()[:55] or "votre site"
        parsed_email = {
            "subject": f"Proposition d'audit web — {company_fb}",
            "body": "\n".join(body_parts),
        }

    synthesis = normalize_synthesis_for_display(synthesis) or synthesis

    return {
        "synthesis": synthesis,
        "issues": issues,
        "call_hooks": call_hooks,
        "email_subject": parsed_email["subject"] if parsed_email else None,
        "email_body": parsed_email["body"] if parsed_email else None,
        "email_skipped": email_skipped,
        "email_skip_reason": email_skip_reason,
        "model_fast": settings.ai_model_fast,
        "model_smart": settings.ai_model_smart,
    }


# ── Batch ─────────────────────────────────────────────────────────────────────

async def run_batch_analysis(session_factory: Any, lead_ids: list[int] | None = None) -> None:
    """
    Traitement séquentiel de tous les leads (ou d'une sélection).
    Appelé en background task FastAPI — ne jamais await depuis l'API directement.
    """
    global _batch_state
    _batch_state.running = True
    _batch_state.processed = 0
    _batch_state.errors = 0
    _batch_state.cancelled = False
    _batch_state.started_at = datetime.now(timezone.utc)
    _batch_state.finished_at = None

    async with session_factory() as db:
        if lead_ids:
            result = await db.execute(select(Lead).where(Lead.id.in_(lead_ids)).order_by(Lead.id))
        else:
            result = await db.execute(
                select(Lead)
                .where(Lead.primary_email.isnot(None))  # Seulement les leads avec email
                .order_by(Lead.quality_score.desc())
            )
        leads = list(result.scalars().all())

    _batch_state.total = len(leads)

    for lead in leads:
        if _batch_state.cancelled:
            logger.info("Batch IA annulé.")
            break

        _batch_state.current_lead = lead.company_name or lead.url
        logger.info(f"Analyse IA lead #{lead.id} — {_batch_state.current_lead}")

        async with session_factory() as db:
            # Vérifier si déjà analysé (status done)
            existing_result = await db.execute(
                select(AiAnalysis).where(AiAnalysis.lead_id == lead.id)
            )
            existing = existing_result.scalar_one_or_none()

            if existing and existing.status in ("done", "skipped"):
                _batch_state.processed += 1
                continue

            if not existing:
                analysis = AiAnalysis(lead_id=lead.id, status="running")
                db.add(analysis)
            else:
                existing.status = "running"
                existing.error_message = None
                analysis = existing

            await db.flush()
            analysis_id = analysis.id
            await db.commit()

        try:
            result_data = await analyze_lead_with_ai(lead)

            async with session_factory() as db:
                obj = await db.get(AiAnalysis, analysis_id)
                if obj:
                    obj.status = "done"
                    obj.synthesis = result_data["synthesis"]
                    obj.issues = json.dumps(result_data["issues"], ensure_ascii=False)
                    ch = result_data.get("call_hooks") or []
                    obj.call_hooks = json.dumps(ch, ensure_ascii=False) if ch else None
                    obj.email_subject = result_data["email_subject"]
                    obj.email_body = result_data["email_body"]
                    obj.email_skipped = result_data["email_skipped"]
                    obj.email_skip_reason = result_data["email_skip_reason"]
                    obj.model_fast = result_data["model_fast"]
                    obj.model_smart = result_data["model_smart"]
                    obj.error_message = None
                await db.commit()

        except Exception as exc:
            logger.error(f"Erreur analyse lead #{lead.id}: {exc}")
            _batch_state.errors += 1
            async with session_factory() as db:
                obj = await db.get(AiAnalysis, analysis_id)
                if obj:
                    obj.status = "error"
                    obj.error_message = str(exc)
                await db.commit()

        _batch_state.processed += 1
        # Petit délai pour ne pas saturer l'API
        await asyncio.sleep(0.5)

    _batch_state.running = False
    _batch_state.finished_at = datetime.now(timezone.utc)
    _batch_state.current_lead = ""
    logger.info(f"Batch IA terminé — {_batch_state.processed}/{_batch_state.total} traités, {_batch_state.errors} erreurs.")

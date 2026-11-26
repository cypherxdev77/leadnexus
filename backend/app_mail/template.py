"""
Module: email/template
Description: Rendu Jinja2 pour les templates d'emails.
             Variables: company_name, primary_email, country, sector, score.
             Sécurité: autoescape activé pour éviter les injections HTML.
"""
from __future__ import annotations
import jinja2

JINJA_ENV = jinja2.Environment(autoescape=True, undefined=jinja2.ChainableUndefined)

SAMPLE_LEAD_DATA: dict[str, str | float] = {
    "company_name": "Exemple SARL",
    "primary_email": "contact@exemple.fr",
    "country": "France",
    "sector": "restauration",
    "score": 8.5,
    "url": "https://exemple.fr",
}


class TemplateRenderer:
    """Rendu Jinja2 pour les templates email."""

    def render(self, template_str: str, context: dict) -> str:
        template = JINJA_ENV.from_string(template_str)
        return template.render(**context)

    def render_subject(self, subject: str, context: dict) -> str:
        return JINJA_ENV.from_string(subject).render(**context)

    def preview(self, template_str: str, sample_lead: dict | None = None) -> str:
        ctx = {**SAMPLE_LEAD_DATA, **(sample_lead or {})}
        return self.render(template_str, ctx)

    def build_context(self, lead_data: dict) -> dict:
        return {
            "company_name": lead_data.get("company_name") or "Votre entreprise",
            "primary_email": lead_data.get("primary_email") or "",
            "country": lead_data.get("country") or "",
            "sector": lead_data.get("sector") or "",
            "score": lead_data.get("quality_score") or 0,
            "url": lead_data.get("url") or "",
        }

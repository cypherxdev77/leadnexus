"""Tests unitaires (sans réseau) : coercion JSON synthèse / email."""
from __future__ import annotations

import pytest

from services.ai_service import (
    _coerce_email_from_raw,
    _coerce_full_analysis_from_raw,
    _coerce_synthesis_from_raw,
    _normalize_email_body_newlines,
    normalize_synthesis_for_display,
)


def test_coerce_synthesis_structured_json() -> None:
    raw = '{"synthesis": "Site correct mais SEO faible.", "issues": ["Lenteur", "Meta vide"]}'
    s, issues = _coerce_synthesis_from_raw(raw)
    assert "SEO" in s
    assert issues == ["Lenteur", "Meta vide"]


def test_coerce_synthesis_legacy_markdown() -> None:
    raw = '```json\n{"synthesis": "OK", "issues": ["a"]}\n```'
    s, issues = _coerce_synthesis_from_raw(raw)
    assert s == "OK"
    assert issues == ["a"]


def test_coerce_email_structured() -> None:
    raw = '{"subject": "Proposition", "body": "Bonjour,\\n\\nTexte assez long pour passer la validation minimale du corps de mail avec au moins trente caractères.\\n\\nCordialement."}'
    out = _coerce_email_from_raw(raw)
    assert out is not None
    assert out["subject"] == "Proposition"
    assert len(out["body"]) >= 30


def test_coerce_email_trop_court_rejete() -> None:
    raw = '{"subject": "x", "body": "court"}'
    assert _coerce_email_from_raw(raw) is None


def test_coerce_full_analysis_json() -> None:
    raw = (
        '{"synthesis": "A", "issues": ["x"], '
        '"subject": "Sujet", "body": "Bonjour,\\n\\n'
        "Texte assez long pour passer le seuil minimal du corps de mail.\\n\\n"
        'Cordialement."}'
    )
    s, issues, mail, hooks = _coerce_full_analysis_from_raw(raw, email_skipped=False)
    assert s == "A"
    assert issues == ["x"]
    assert mail is not None
    assert mail["subject"] == "Sujet"
    assert hooks == []


def test_coerce_full_analysis_with_call_hooks() -> None:
    raw = (
        '{"synthesis": "A", "issues": ["x"], "call_hooks": ["Phrase 1", "Phrase 2", "P3", "P4"], '
        '"subject": "Sujet", "body": "Bonjour,\\n\\n'
        "Texte assez long pour passer le seuil minimal du corps de mail.\\n\\n"
        'Cordialement."}'
    )
    s, issues, mail, hooks = _coerce_full_analysis_from_raw(raw, email_skipped=False)
    assert hooks == ["Phrase 1", "Phrase 2", "P3", "P4"]


def test_coerce_full_analysis_skipped_no_mail() -> None:
    raw = '{"synthesis": "OK", "issues": [], "subject": "", "body": ""}'
    s, issues, mail, hooks = _coerce_full_analysis_from_raw(raw, email_skipped=True)
    assert s == "OK"
    assert mail is None
    assert hooks == []


def test_normalize_synthesis_json_blob_stored_in_field() -> None:
    """Le modèle a parfois tout l'objet JSON dans le champ synthesis."""
    blob = (
        '{"synthesis":"Le site est bien.","issues":["Un point"],'
        '"subject":"S","body":"Bonjour,\\n\\nTexte assez long pour passer le seuil minimal du corps de mail.\\n\\nCordialement."}'
    )
    out = normalize_synthesis_for_display(blob)
    assert out == "Le site est bien."


def test_normalize_litteraux_backslash_n() -> None:
    """Modèle qui renvoie des \\n littéraux dans la chaîne (pas de vrais sauts de ligne)."""
    raw = "Bonjour,\\n\\nParagraphe suivant."
    out = _normalize_email_body_newlines(raw)
    assert out == "Bonjour,\n\nParagraphe suivant."
    assert "\\n" not in out

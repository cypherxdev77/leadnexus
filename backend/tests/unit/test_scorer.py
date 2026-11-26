"""Tests unitaires pour analysis/scorer.py"""
import pytest
from scraping.models import RawLeadData
from analysis.scorer import score_lead, get_score_breakdown, MAX_SCORE


def _make_raw(**kwargs) -> RawLeadData:
    defaults = dict(
        url="https://test.fr",
        emails=[], phones=[], company_name=None,
        address=None, social_links={}, detected_tech=[],
        meta_description=None, final_url="https://test.fr", error=None,
    )
    defaults.update(kwargs)
    return RawLeadData(**defaults)


def test_score_empty_lead():
    # Aucun contenu utile ni final_url → score 0 (no_redirect_error non attribué)
    raw = _make_raw(final_url=None)
    score = score_lead(raw)
    assert score == 0.0


def test_score_full_lead():
    raw = _make_raw(
        emails=["contact@test.fr", "info@test.fr"],
        phones=["01 23 45 67 89"],
        company_name="Test SARL",
        address="1 rue Test, 75001 Paris",
        social_links={"linkedin": "https://linkedin.com/company/test"},
        detected_tech=["WordPress", "Bootstrap"],
        meta_description="Description de test",
    )
    score = score_lead(raw)
    assert score > 8.0
    assert score <= MAX_SCORE


def test_score_only_email():
    raw = _make_raw(emails=["contact@test.fr"], final_url=None)
    score = score_lead(raw)
    assert score == 3.0


def test_score_email_plus_phone():
    raw = _make_raw(emails=["contact@test.fr"], phones=["0123456789"], final_url=None)
    score = score_lead(raw)
    assert score == 4.5


def test_score_breakdown_keys():
    raw = _make_raw(emails=["a@b.fr"])
    breakdown = get_score_breakdown(raw)
    assert "has_primary_email" in breakdown
    assert "has_phone" in breakdown
    assert "has_company_name" in breakdown


def test_score_max_not_exceeded():
    raw = _make_raw(
        emails=["a@b.fr", "b@c.fr"],
        phones=["0600000000"],
        company_name="X",
        address="Paris",
        social_links={"twitter": "x"},
        detected_tech=["React", "Vue"],
        meta_description="desc",
        final_url="https://b.fr",
    )
    assert score_lead(raw) <= MAX_SCORE


def test_score_multiple_emails_bonus():
    raw1 = _make_raw(emails=["a@b.fr"])
    raw2 = _make_raw(emails=["a@b.fr", "b@b.fr"])
    assert score_lead(raw2) > score_lead(raw1)


def test_score_no_redirect_bonus():
    raw1 = _make_raw(emails=["a@b.fr"], final_url="https://b.fr", error=None)
    raw2 = _make_raw(emails=["a@b.fr"], error="Timeout")
    assert score_lead(raw1) > score_lead(raw2)

"""Tests unitaires pour analysis/validator.py"""
from scraping.models import RawLeadData
from analysis.validator import validate_lead


def _raw(**kwargs) -> RawLeadData:
    defaults = dict(url="https://test.fr", emails=["a@b.fr"], phones=[], company_name=None, error=None, final_url="https://test.fr")
    defaults.update(kwargs)
    return RawLeadData(**defaults)


def test_valid_lead_with_email():
    result = validate_lead(_raw())
    assert result.is_valid


def test_invalid_no_url():
    result = validate_lead(_raw(url=""))
    assert not result.is_valid


def test_invalid_scraping_error():
    result = validate_lead(_raw(error="Timeout"))
    assert not result.is_valid
    assert any("Erreur scraping" in e for e in result.errors)


def test_invalid_no_content():
    result = validate_lead(_raw(emails=[], phones=[], company_name=None))
    assert not result.is_valid


def test_valid_with_company_name_no_email():
    result = validate_lead(_raw(emails=[], company_name="Test SARL", phones=[]))
    assert result.is_valid


def test_valid_with_phone_no_email():
    result = validate_lead(_raw(emails=[], phones=["0123456789"]))
    assert result.is_valid

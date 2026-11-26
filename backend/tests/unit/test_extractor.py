"""Tests unitaires pour scraping/extractor.py"""
import pytest
from scraping.extractor import (
    extract_emails, extract_phones, extract_company_name,
    extract_social_links, detect_technologies, extract_meta_description,
)

HTML_SAMPLE = """
<html><head>
<title>Boulangerie Martin | Pain frais à Paris</title>
<meta name="description" content="Boulangerie artisanale depuis 1985"/>
<meta property="og:site_name" content="Boulangerie Martin"/>
</head><body>
<p>Contactez-nous: contact@boulangerie-martin.fr et info@boulangerie-martin.fr</p>
<p>Tel: 01 23 45 67 89</p>
<p>3 Rue de la Paix, 75001 Paris</p>
<a href="https://www.facebook.com/boulangeremartin">Facebook</a>
<a href="https://www.linkedin.com/company/boulangerie-martin">LinkedIn</a>
<link rel="stylesheet" href="https://cdn.shopify.com/assets/styles.css"/>
<script src="wp-content/themes/main.js"></script>
</body></html>
"""


def test_extract_emails_basic():
    emails = extract_emails(HTML_SAMPLE, "https://boulangerie-martin.fr")
    assert "contact@boulangerie-martin.fr" in emails
    assert "info@boulangerie-martin.fr" in emails


def test_extract_emails_no_invalid_domains():
    html = '<p>test@example.com bad@test.com valid@real-domain.fr</p>'
    emails = extract_emails(html, "https://example.com")
    assert "test@example.com" not in emails
    assert "valid@real-domain.fr" in emails


def test_extract_phones():
    phones = extract_phones(HTML_SAMPLE)
    assert len(phones) >= 1
    assert any("01 23 45 67 89" in p or "0123456789" in p for p in phones)


def test_extract_company_name_from_og():
    name = extract_company_name(HTML_SAMPLE, "https://boulangerie-martin.fr")
    assert name == "Boulangerie Martin"


def test_extract_company_name_fallback_title():
    html = "<html><head><title>Mon Entreprise - Accueil</title></head></html>"
    name = extract_company_name(html, "https://mon-entreprise.fr")
    assert name == "Mon Entreprise"


def test_extract_social_links():
    links = extract_social_links(HTML_SAMPLE)
    assert "facebook" in links
    assert "linkedin" in links


def test_detect_technologies_shopify():
    techs = detect_technologies(HTML_SAMPLE)
    assert "Shopify" in techs


def test_detect_technologies_wordpress():
    techs = detect_technologies(HTML_SAMPLE)
    assert "WordPress" in techs


def test_extract_meta_description():
    desc = extract_meta_description(HTML_SAMPLE)
    assert desc == "Boulangerie artisanale depuis 1985"

"""Tests unitaires pour mailer/template.py"""
from mailer.template import TemplateRenderer


def test_render_basic():
    r = TemplateRenderer()
    assert "SARL Test" in r.render("Bonjour {{company_name}}", {"company_name": "SARL Test"})


def test_render_subject():
    r = TemplateRenderer()
    assert "Boulangerie" in r.render_subject("Offre pour {{company_name}}", {"company_name": "Boulangerie"})


def test_render_missing_variable():
    r = TemplateRenderer()
    result = r.render("Hello {{missing_var}}", {})
    assert result is not None


def test_preview():
    r = TemplateRenderer()
    assert "Exemple SARL" in r.preview("Bonjour {{company_name}}")


def test_render_html_autoescape():
    r = TemplateRenderer()
    result = r.render("{{name}}", {"name": "<script>alert('xss')</script>"})
    assert "<script>" not in result


def test_build_context_defaults():
    r = TemplateRenderer()
    ctx = r.build_context({})
    assert ctx["company_name"] == "Votre entreprise"
    assert "score" in ctx

"""
Module: scraping/normalizer
Description: Normalisation d'URLs, emails, téléphones. Fonction de hash URL.
             Module unique — supprime les duplications avec les anciens scripts.
"""
from __future__ import annotations
import hashlib
import re
from urllib.parse import urlparse, urlunparse, urlencode, parse_qs


def normalize_url(url: str) -> str:
    """Normalise une URL: lowercase, supprime trailing slash, retire utm_*."""
    url = url.strip().lower()
    parsed = urlparse(url)
    scheme = parsed.scheme or "https"
    netloc = re.sub(r"^www\.", "", parsed.netloc)
    path = parsed.path.rstrip("/") or "/"
    query_params = {k: v for k, v in parse_qs(parsed.query).items() if not k.startswith("utm_")}
    query = urlencode({k: v[0] for k, v in query_params.items()}, doseq=False)
    return urlunparse((scheme, netloc, path, "", query, ""))


def compute_url_hash(url: str) -> str:
    """SHA256 de l'URL normalisée. Utilisé comme clé de déduplication."""
    normalized = normalize_url(url)
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def normalize_email(email: str) -> str:
    return email.lower().strip()


def normalize_phone(phone: str) -> str:
    """Normalise un numéro de téléphone français vers format national."""
    digits = re.sub(r"\D", "", phone)
    if digits.startswith("33") and len(digits) == 11:
        digits = "0" + digits[2:]
    if len(digits) == 10 and digits.startswith("0"):
        return f"{digits[0:2]} {digits[2:4]} {digits[4:6]} {digits[6:8]} {digits[8:10]}"
    return phone.strip()


def deduplicate_list(items: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for item in items:
        if item not in seen:
            seen.add(item)
            result.append(item)
    return result

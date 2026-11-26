"""
Module: discovery/searcher
Description: Moteur de recherche DuckDuckGo via duckduckgo-search (Python lib).
             La lib utilise l'API DDG lite sans Playwright — non bloqué.
             Structure des requêtes portée de ScrapLeadsPython/main.py.
"""
from __future__ import annotations
import asyncio
import logging
from urllib.parse import urlparse

logger = logging.getLogger("leadsqg.discovery.searcher")

BLACKLIST = {
    "facebook.com", "instagram.com", "twitter.com", "x.com", "linkedin.com",
    "youtube.com", "tiktok.com", "pagesjaunes.fr", "yelp.fr", "yelp.com",
    "tripadvisor.fr", "tripadvisor.com", "google.com", "google.fr",
    "leboncoin.fr", "lafourchette.com", "thefork.com", "booking.com",
    "airbnb.fr", "airbnb.com", "wikipedia.org", "amazon.fr", "amazon.com",
    "pages-blanches.fr", "kompass.com", "societe.com", "manageo.fr",
    "verif.com", "infogreffe.fr", "pinterest.com", "snapchat.com",
    "trustpilot.com", "avis-verifies.com",
    "annuaire-des-entreprises.data.gouv.fr",
}


def _normalize_url(raw: str) -> str | None:
    """Normalise une URL : garde seulement scheme + netloc."""
    try:
        if not raw.startswith("http"):
            raw = "https://" + raw
        p = urlparse(raw)
        if p.scheme not in ("http", "https") or not p.netloc or "." not in p.netloc:
            return None
        return f"{p.scheme}://{p.netloc}"
    except Exception:
        return None


def _is_valid(url: str) -> bool:
    try:
        netloc = urlparse(url).netloc.lower().lstrip("www.")
        return not any(b in netloc for b in BLACKLIST)
    except Exception:
        return False


def _sync_search(query: str, max_results: int) -> list[str]:
    """Exécutée dans un thread pour ne pas bloquer l'event loop."""
    from ddgs import DDGS
    results: list[str] = []
    try:
        with DDGS() as ddgs:
            for r in ddgs.text(query, region="fr-fr", safesearch="off", max_results=max_results):
                url = r.get("href", "")
                normalized = _normalize_url(url)
                if normalized and _is_valid(normalized):
                    results.append(normalized)
    except Exception as exc:
        logger.warning("DDGS erreur '%s': %s", query, exc)
    # Déduplication ordre préservé
    return list(dict.fromkeys(results))


async def search_urls(query: str, max_results: int = 10) -> list[str]:
    """Recherche DuckDuckGo asynchrone (thread pool)."""
    urls = await asyncio.to_thread(_sync_search, query, max_results)
    logger.debug("DDG '%s' → %d URLs", query, len(urls))
    return urls


async def close_browser() -> None:
    """No-op : pas de browser Playwright ici."""
    pass

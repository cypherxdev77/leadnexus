"""
Module: scraping/extractor
Description: Extraction d'emails, téléphones, nom d'entreprise, réseaux sociaux,
             technos détectées depuis le HTML d'une page web.
             Aucune API externe, traitement local uniquement.

Extraction emails (3 niveaux) :
  1. Attributs href="mailto:..." (le plus fiable — texte brut, jamais obfusqué)
  2. Regex sur texte brut (balises HTML retirées)
  3. Dé-obfuscation : [at], (at), " at ", _at_, [dot], (dot), etc.
"""
from __future__ import annotations
import html as html_lib
import re
from bs4 import BeautifulSoup
from urllib.parse import urlparse

EMAIL_REGEX = re.compile(
    r"[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,10}", re.IGNORECASE
)

# Patterns d'obfuscation courants
_OBFUSCATION_PATTERNS: list[tuple[re.Pattern, str]] = [
    (re.compile(r"\s*\[at\]\s*", re.IGNORECASE), "@"),
    (re.compile(r"\s*\(at\)\s*", re.IGNORECASE), "@"),
    (re.compile(r"\s+ at \s+", re.IGNORECASE), "@"),
    (re.compile(r"\s*_at_\s*", re.IGNORECASE), "@"),
    (re.compile(r"\s*AT\s+", re.IGNORECASE), "@"),
    (re.compile(r"\s*\[dot\]\s*", re.IGNORECASE), "."),
    (re.compile(r"\s*\(dot\)\s*", re.IGNORECASE), "."),
    (re.compile(r"\s+dot\s+", re.IGNORECASE), "."),
]
PHONE_PATTERNS = [
    re.compile(r"(?:\+33|0033|0)\s*[1-9](?:[\s.\-]?\d{2}){4}"),
    re.compile(r"\+\d{1,3}[\s.\-]?\(?\d{1,4}\)?[\s.\-]?\d{1,4}[\s.\-]?\d{1,9}"),
    re.compile(r"\b\d{2}[\s.\-]\d{2}[\s.\-]\d{2}[\s.\-]\d{2}[\s.\-]\d{2}\b"),
]
SOCIAL_PATTERNS: dict[str, re.Pattern] = {
    "linkedin": re.compile(r"https?://(?:www\.)?linkedin\.com/(?:company|in)/[^\"'\s]+"),
    "twitter": re.compile(r"https?://(?:www\.)?(?:twitter|x)\.com/[^\"'\s]+"),
    "facebook": re.compile(r"https?://(?:www\.)?facebook\.com/[^\"'\s]+"),
    "instagram": re.compile(r"https?://(?:www\.)?instagram\.com/[^\"'\s]+"),
    "youtube": re.compile(r"https?://(?:www\.)?youtube\.com/(?:c|channel|user)/[^\"'\s]+"),
}
INVALID_EMAIL_DOMAINS = {"example.com", "test.com", "domain.com", "email.com", "sentry.io"}
TECH_SIGNATURES: dict[str, str] = {
    "WordPress": "wp-content",
    "Shopify": "cdn.shopify.com",
    "Wix": "wixstatic.com",
    "Squarespace": "squarespace.com",
    "Webflow": "webflow.com",
    "React": "react.min.js",
    "Vue.js": "vue.min.js",
    "Angular": "angular.min.js",
    "Bootstrap": "bootstrap.min.css",
    "PrestaShop": "prestashop",
    "Magento": "magento",
    "Drupal": "drupal.js",
    "Joomla": "joomla",
}


def _clean_email(email: str) -> str | None:
    """Normalise et valide un email candidat."""
    email = email.lower().strip().strip(".")
    if "@" not in email:
        return None
    local, _, domain = email.partition("@")
    if not local or not domain or "." not in domain:
        return None
    if domain in INVALID_EMAIL_DOMAINS:
        return None
    # Rejeter les faux positifs courants (images, scripts, etc.)
    if any(email.endswith(ext) for ext in (".png", ".jpg", ".gif", ".js", ".css")):
        return None
    return email


def _deobfuscate_text(text: str) -> str:
    """Tente de déchiffrer les emails obfusqués courants."""
    for pattern, replacement in _OBFUSCATION_PATTERNS:
        text = pattern.sub(replacement, text)
    return text


def _extract_mailto_emails(soup: BeautifulSoup) -> set[str]:
    """Extrait les emails depuis href='mailto:...' — méthode la plus fiable."""
    emails: set[str] = set()
    for tag in soup.find_all("a", href=True):
        href = str(tag["href"])
        if href.lower().startswith("mailto:"):
            raw = href[7:].split("?")[0].strip()
            cleaned = _clean_email(raw)
            if cleaned:
                emails.add(cleaned)
    return emails


def extract_emails(html: str, url: str) -> list[str]:
    """
    Extraction multi-niveaux des emails depuis le HTML :
    1. href=mailto: (fiable, direct)
    2. Regex sur texte brut
    3. Dé-obfuscation (at), [at], etc.
    """
    soup = BeautifulSoup(html, "html.parser")
    found: set[str] = set()

    # Niveau 1 — mailto: links
    found |= _extract_mailto_emails(soup)

    # Niveau 2 — regex sur texte brut (sans balises HTML)
    plain_text = soup.get_text(separator=" ")
    for raw in EMAIL_REGEX.findall(plain_text):
        c = _clean_email(raw)
        if c:
            found.add(c)

    # Niveau 3 — dé-obfuscation sur le texte brut
    deobf_text = _deobfuscate_text(plain_text)
    if deobf_text != plain_text:
        for raw in EMAIL_REGEX.findall(deobf_text):
            c = _clean_email(raw)
            if c:
                found.add(c)

    # Filtrage final : exclure le domaine source lui-même (adresses générées)
    site_domain = urlparse(url).netloc.lstrip("www.")
    return sorted(e for e in found if not _is_fake_email(e, site_domain))


def _is_fake_email(email: str, site_domain: str) -> bool:
    """Filtre les faux positifs évidents (placeholder, image, script)."""
    for pat in (".png@", ".jpg@", ".gif@", ".svg@", ".js@", ".css@",
                "yourdomain", "example.", "test@", "user@", "email@email"):
        if pat in email:
            return True
    return False


def find_contact_page_urls(html: str, base_url: str) -> list[str]:
    """
    Retourne les URLs candidates pour les pages contact/à-propos.
    Cherche des liens dont le texte ou l'href contient des mots-clés contact.
    """
    from urllib.parse import urljoin
    soup = BeautifulSoup(html, "html.parser")
    base_domain = urlparse(base_url).netloc
    keywords = {"contact", "nous-contacter", "contactez", "about", "a-propos", "apropos",
                 "joindre", "coordonnees", "mentions", "equipe", "team", "info"}
    candidates: list[str] = []
    seen: set[str] = set()

    for a in soup.find_all("a", href=True):
        href = str(a["href"]).strip()
        if not href or href.startswith("#") or href.startswith("mailto:") or href.startswith("tel:"):
            continue
        full = urljoin(base_url, href)
        if urlparse(full).netloc != base_domain:
            continue  # Pas de liens externes
        path = urlparse(full).path.lower()
        anchor_text = a.get_text(separator=" ").lower()
        if any(kw in path or kw in anchor_text for kw in keywords):
            if full not in seen:
                seen.add(full)
                candidates.append(full)

    # Priorité aux URLs courtes (page contact directe > sous-pages)
    return sorted(candidates, key=lambda u: len(urlparse(u).path))[:5]


def extract_phones(html: str) -> list[str]:
    found: set[str] = set()
    clean_html = re.sub(r"<[^>]+>", " ", html)
    for pattern in PHONE_PATTERNS:
        for match in pattern.findall(clean_html):
            normalized = re.sub(r"[\s.\-]", "", str(match))
            if len(normalized) >= 10:
                found.add(str(match).strip())
    return sorted(found)


def extract_company_name(html: str, url: str) -> str | None:
    soup = BeautifulSoup(html, "html.parser")
    og = soup.find("meta", property="og:site_name")
    if og and og.get("content"):
        return str(og["content"]).strip()[:200]
    title = soup.find("title")
    if title and title.text:
        parts = re.split(r"[|\-–—]", title.text)
        name = parts[0].strip()
        if 2 < len(name) < 100:
            return name
    h1 = soup.find("h1")
    if h1 and h1.text.strip():
        return h1.text.strip()[:200]
    return None


def extract_address(html: str) -> str | None:
    address_patterns = [
        re.compile(r"\b\d{1,4}\s+[A-Za-zÀ-ÿ\s]+,\s*\d{5}\s+[A-Za-zÀ-ÿ\s]+", re.IGNORECASE),
        re.compile(r"\d{5}\s+[A-Za-zÀ-ÿ\s-]{2,50}(?:,\s*France)?", re.IGNORECASE),
    ]
    clean_text = re.sub(r"<[^>]+>", " ", html)
    for pattern in address_patterns:
        match = pattern.search(clean_text)
        if match:
            return match.group().strip()[:500]
    return None


def extract_social_links(html: str) -> dict[str, str]:
    links: dict[str, str] = {}
    for network, pattern in SOCIAL_PATTERNS.items():
        match = pattern.search(html)
        if match:
            links[network] = match.group()
    return links


def extract_meta_description(html: str) -> str | None:
    soup = BeautifulSoup(html, "html.parser")
    meta = soup.find("meta", attrs={"name": "description"})
    if meta and meta.get("content"):
        return str(meta["content"])[:500]
    og = soup.find("meta", property="og:description")
    if og and og.get("content"):
        return str(og["content"])[:500]
    return None


def detect_technologies(html: str, headers: dict[str, str] | None = None) -> list[str]:
    techs: list[str] = []
    html_lower = html.lower()
    for tech, signature in TECH_SIGNATURES.items():
        if signature.lower() in html_lower:
            techs.append(tech)
    if headers:
        server = headers.get("server", "").lower()
        if "apache" in server:
            techs.append("Apache")
        if "nginx" in server:
            techs.append("Nginx")
        if "cloudflare" in server:
            techs.append("Cloudflare")
    return techs


def extract_all(html: str, url: str, final_url: str, headers: dict[str, str] | None = None) -> dict:
    return {
        "emails": extract_emails(html, url),
        "phones": extract_phones(html),
        "company_name": extract_company_name(html, url),
        "address": extract_address(html),
        "social_links": extract_social_links(html),
        "meta_description": extract_meta_description(html),
        "detected_tech": detect_technologies(html, headers),
    }

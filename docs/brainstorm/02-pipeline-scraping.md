# 02 — Pipeline de Scraping

> Fichier : `02-pipeline-scraping.md`  
> Priorité : Critique — cœur du système de génération de leads

---

## Vue d'ensemble du pipeline

```
[Sources URL]
     ↓
[Planificateur / Scheduler]
     ↓
[Queue de jobs (Redis / asyncio.Queue)]
     ↓
[Workers Playwright (pool N workers)]
     ↓
[Extraction brute des données]
     ↓
[Nettoyage & normalisation]
     ↓
[Module Analyse (scoring, enrichissement)]
     ↓
[Déduplication]
     ↓
[Écriture en DB (SQLite/SQLAlchemy)]
     ↓
[Notification WebSocket → Dashboard]
```

---

## Composants du pipeline

### 1. Planificateur (Scheduler)

**Rôle** : alimenter la queue de jobs avec des URLs à scraper, selon une cadence configurable.

**Options envisagées** :

| Option | Avantages | Inconvénients | Décision |
|--------|-----------|---------------|----------|
| **Celery + Redis** | Robuste, retry natif, monitoring | Dépendance Redis, complexité | ✅ Recommandé |
| **asyncio.Queue** | Léger, pas de dépendance | Pas de persistance des jobs | ✅ Option simplifiée (MVP rapide) |
| APScheduler | Simple à configurer | Moins robuste pour le volume | 🔲 Non retenu |

**Décision MVP** : `asyncio.Queue` + `asyncio.TaskGroup` pour le MVP. Migration Celery si le volume dépasse 5 000 sites/jour.

**Cadence cible** : 3 000–4 000 URLs/jour → ~2,5 à 3,3 sites/minute → 1 job toutes les 18–24 secondes pour 1 worker, ou 4–6 workers en parallèle.

**Sources d'URLs** :
- Listes importées manuellement (CSV/JSON)
- Résultats de recherche Google / Bing scrapés (via SerpAPI ou scraping direct)
- Annuaires métiers (Pages Jaunes, Kompass, etc.)
- Fichiers de seeds persistés en DB

---

### 2. Workers Playwright

**Rôle** : charger les pages, extraire les données brutes.

**Configuration du pool** :
- **N workers concurrent** : 4 à 8 workers (configurable via `.env`)
- **Mode headless** : oui par défaut
- **Browser** : Chromium (Playwright)
- **Timeout par page** : 15 secondes max
- **Retry automatique** : 2 tentatives avant abandon

**Stratégie d'extraction** :

```
Pour chaque URL :
  1. Charger la page (avec timeout 15s)
  2. Attendre networkidle (ou DOMContentLoaded)
  3. Extraire : title, meta description, emails, téléphones, adresses, liens réseaux sociaux
  4. Détecter la technologie du site (stack, CMS, etc.)
  5. Capturer screenshot optionnel (configurable)
  6. Retourner RawLeadData ou ErrorRecord
```

**Données extraites par site** :
- Nom de l'entreprise (depuis `<title>`, balises structurées)
- Emails (regex sur le HTML + liens `mailto:`)
- Numéros de téléphone (regex + hreflang)
- Adresse physique (si disponible)
- Réseaux sociaux (LinkedIn, Twitter/X, Facebook, Instagram)
- Secteur d'activité (heuristique sur contenu)
- Technologie détectée (Wappalyzer-like)
- URL canonique finale (après redirections)
- Code HTTP de réponse
- Timestamp de scraping

---

### 3. Gestion des erreurs et reprises

**Types d'erreurs gérées** :

| Type | Action |
|------|--------|
| Timeout | Retry ×2, puis marquer `failed_timeout` |
| Connexion refusée | Retry ×1 avec délai 30s, puis `failed_connection` |
| Blocage (403/429) | Délai exponentiel + rotation proxy, puis abandon |
| Contenu vide | Marquer `failed_empty`, log |
| Exception inattendue | Log complet, stack trace, continuer |

**Reprise automatique** :
- Tous les jobs échoués sont stockés en DB avec leur état
- Un job de reprise tourne toutes les 6 heures pour relancer les `failed_*` (max 3 tentatives totales)
- Les abandons définitifs sont archivés avec le motif

---

### 4. Anti-ban et évasion

**Stratégies implementées** :

- **Rotation User-Agent** : liste de 50+ user-agents réels, tirage aléatoire par requête
- **Délais aléatoires** : entre 1 et 5 secondes entre chaque scrape par worker (configurable)
- **Rotation de proxys** : support liste de proxys SOCKS5/HTTP dans `.env` (optionnel MVP)
- **Limitation de fréquence par domaine** : max 1 requête/10s par domaine racine
- **Accept-Language et headers réalistes** : simuler un vrai navigateur
- **Pas de scraping réseaux sociaux** : hors scope légal

**Limites acceptées MVP** :
- Pas de CAPTCHA solving automatique (coût + complexité)
- Pas de proxies résidentiels (coût élevé — option V2)

---

### 5. Format de sortie (RawLeadData)

```python
# Structure de données en sortie du worker
{
  "url": "https://example.com",
  "final_url": "https://www.example.com/",
  "http_status": 200,
  "scraped_at": "2026-03-12T10:30:00Z",
  "company_name": "Example Corp",
  "emails": ["contact@example.com", "info@example.com"],
  "phones": ["+33 1 23 45 67 89"],
  "address": "12 rue de la Paix, 75001 Paris",
  "social_links": {
    "linkedin": "https://linkedin.com/company/example",
    "twitter": null,
    "facebook": "https://facebook.com/example"
  },
  "detected_tech": ["WordPress", "WooCommerce"],
  "sector_hint": "e-commerce",
  "meta_description": "Boutique en ligne de...",
  "error": null
}
```

---

### 6. Concurrence et performance

**Calcul de charge** :
- 4 000 sites/jour ÷ 16h actives = 250 sites/heure = ~4 sites/minute
- Avec 4 workers en parallèle + 10s de délai moyen = ~24 sites/minute
- Marge suffisante, workers peuvent être réduits à 2 pour économiser les ressources

**Monitoring du pipeline** :
- File d'attente : longueur en temps réel (WebSocket → dashboard)
- Workers : statut actif/inactif, dernière URL traitée
- Taux de succès en glissant (dernière heure, dernier jour)
- Alertes si taux d'erreur > 10%

---

## Modules Python correspondants

```
backend/
  scraping/
    scheduler.py        # Planificateur de jobs
    worker.py           # Worker Playwright (1 instance = 1 contexte navigateur)
    pool.py             # Pool de workers (gestion concurrence)
    extractor.py        # Extraction données brutes depuis HTML
    normalizer.py       # Nettoyage et normalisation des données
    anti_ban.py         # Rotation UA, délais, proxys
    retry.py            # Logique de retry et reprise
    models.py           # RawLeadData, ErrorRecord (dataclasses)
```

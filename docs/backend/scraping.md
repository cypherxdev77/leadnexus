# Pipeline de Scraping — LeadsQG

## Architecture

```
Scheduler (asyncio)
    │
    ├── Queue: asyncio.Queue[(job_id, url, source)]
    │
    └── WorkerPool (N workers Playwright Chromium)
            │
            └── ScrapingWorker × N
                    ├── Anti-ban (rotation UA, délais, viewports)
                    ├── Playwright (goto, wait, content)
                    └── Extractor (emails, phones, tech, social, address)
                            │
                            └── Analysis Pipeline
                                    ├── Validator (rejette si invalide)
                                    ├── Deduplicator (hash SHA256 URL)
                                    ├── Scorer (0–10 pondéré)
                                    ├── Enricher (pays, secteur)
                                    ├── Segmenter (tags auto)
                                    └── Persistance DB (Lead + Tags)
```

## Configuration (`.env`)

| Variable | Défaut | Description |
|----------|--------|-------------|
| `SCRAPING_WORKERS` | 4 | Nombre de workers Playwright en parallèle |
| `SCRAPING_DELAY_MIN` | 1.0 | Délai minimum entre requêtes (secondes) |
| `SCRAPING_DELAY_MAX` | 5.0 | Délai maximum entre requêtes (secondes) |

## Commandes

```bash
# Démarrer le pipeline via l'API
curl -X POST http://localhost:8000/pipeline/start

# Ajouter des URLs
curl -X POST http://localhost:8000/pipeline/enqueue \
  -H "Content-Type: application/json" \
  -d '{"urls": ["https://site.fr"], "source": "manual"}'

# Statut
curl http://localhost:8000/pipeline/status
```

## Score qualité (0–10)

| Critère | Points |
|---------|--------|
| Email principal valide | +3.0 |
| Téléphone détecté | +1.5 |
| Nom entreprise | +1.0 |
| Adresse physique | +1.0 |
| ≥ 1 lien social | +0.5 |
| Meta description | +0.5 |
| ≥ 1 techno détectée | +0.5 |
| ≥ 2 emails | +0.5 |
| URL finale accessible | +0.5 |
| Secteur détecté | +0.5 |

## Modules clés

| Module | Fichier | Lignes clés |
|--------|---------|-------------|
| Anti-ban | `scraping/anti_ban.py` | L.1–50 (USER_AGENTS, delays) |
| Extraction emails | `scraping/extractor.py` | L.25–40 (EMAIL_REGEX) |
| Worker Playwright | `scraping/worker.py` | L.50–100 (scrape()) |
| Pool workers | `scraping/pool.py` | L.30–60 (process_job()) |
| Scheduler | `scraping/scheduler.py` | L.35–80 (_run_loop()) |
| Validation | `analysis/validator.py` | L.15–40 (validate_lead()) |
| Scoring | `analysis/scorer.py` | L.25–55 (score_lead()) |
| Pipeline | `analysis/pipeline.py` | L.20–80 (process_single()) |

# PLAN_GLOBAL — LeadsQG

> Document de planification global du projet  
> Date : 2026-03-12 | Version : 1.0

---

## Résumé exécutif

**LeadsQG** est un système automatisé de génération et gestion de leads B2B. Il scrape 3 000 à 4 000 sites par jour avec Playwright, analyse et qualifie les leads, les stocke en DB, et les expose via une webapp Next.js sur le port 26000. Un système d'emailing massif via ProtonMail complète l'offre.

**Stack** : Python (FastAPI + Playwright + SQLAlchemy) + TypeScript (Next.js App Router)  
**DB** : SQLite (MVP) → PostgreSQL (V2)  
**Objectif principal** : 1 500+ leads/jour, pipeline 100% automatisé

---

## Phases du MVP

### Phase 0 — Fondations (Jour 1–2)

**Objectif** : structure du projet, configuration, DB opérationnelle.

| Tâche | Module | Critère de done |
|-------|--------|----------------|
| Créer l'arborescence des dossiers | — | Structure complète créée |
| Configurer `pyproject.toml` (ruff, mypy, pytest) | backend | `ruff check` et `mypy` passent |
| Créer `.env.example` | — | Toutes les variables documentées |
| Définir les modèles SQLAlchemy | `db/models/` | 5 modèles créés |
| Créer les migrations Alembic | `alembic/` | `alembic upgrade head` OK |
| Configurer Next.js (port 26000, tsconfig strict) | frontend | `bun run build` OK |
| Installer shadcn/ui + Tailwind | frontend | Composants de base disponibles |

**Dépendances** : aucune  
**Livrable** : projet initialisé, DB vide fonctionnelle, apps démarrent sans erreur

---

### Phase 1 — Pipeline de scraping (Jour 3–5)

**Objectif** : scraper des URLs et stocker des leads bruts en DB.

| Tâche | Module | Critère de done |
|-------|--------|----------------|
| Implémenter le `worker.py` Playwright | `scraping/` | Scrape une URL, retourne `RawLeadData` |
| Implémenter le `pool.py` (N workers async) | `scraping/` | 4 workers en parallèle fonctionnels |
| Implémenter `extractor.py` (emails, téléphones) | `scraping/` | Extraction correcte sur 10 sites test |
| Implémenter `anti_ban.py` (UA rotation, délais) | `scraping/` | Délais aléatoires actifs |
| Implémenter `retry.py` | `scraping/` | Retry ×2 sur timeout |
| Implémenter `scheduler.py` (queue asyncio) | `scraping/` | Jobs distribués aux workers |
| Tests unitaires extractor | `tests/unit/` | ≥ 5 cas testés |

**Dépendances** : Phase 0  
**Livrable** : pipeline capable de scraper une liste d'URLs et stocker les résultats bruts

---

### Phase 2 — Module d'analyse (Jour 6–7)

**Objectif** : transformer les données brutes en leads qualifiés en DB.

| Tâche | Module | Critère de done |
|-------|--------|----------------|
| Implémenter `validator.py` | `analysis/` | Rejet correct des leads invalides |
| Implémenter `scorer.py` | `analysis/` | Score 0–10 calculé, tests unitaires OK |
| Implémenter `enricher.py` (interne) | `analysis/` | Pays, secteur déduits |
| Implémenter `segmenter.py` (catégorie + tags auto) | `analysis/` | Tags auto appliqués correctement |
| Implémenter `deduplicator.py` | `analysis/` | Hash URL, doublons détectés |
| Implémenter `pipeline.py` (orchestration) | `analysis/` | RawLeadData → EnrichedLead → DB |
| Tests unitaires scorer + validator | `tests/unit/` | Couverture ≥ 90% |

**Dépendances** : Phase 0, Phase 1  
**Livrable** : leads analysés, scorés, dédupliqués et persistés en DB

---

### Phase 3 — API FastAPI (Jour 8–10)

**Objectif** : exposer toutes les données via une API REST + WebSocket.

| Tâche | Module | Critère de done |
|-------|--------|----------------|
| Implémenter `api/leads.py` (CRUD + filtres) | `app/api/` | CRUD complet testé via Swagger |
| Implémenter `api/tags.py` (CRUD) | `app/api/` | CRUD tags fonctionnel |
| Implémenter `api/categories.py` (arborescence CRUD) | `app/api/` | Arborescence créable/modifiable |
| Implémenter `api/campaigns.py` (CRUD) | `app/api/` | Campagnes créables |
| Implémenter `api/pipeline.py` (start/stop/status) | `app/api/` | Contrôle pipeline depuis API |
| Implémenter `api/websocket.py` (événements live) | `app/api/` | WebSocket connecté, events reçus |
| Créer les repositories (lead, tag, category, campaign) | `db/repositories/` | Requêtes DB avec filtres OK |
| Tests d'intégration API | `tests/integration/` | Couverture ≥ 80% routes principales |

**Dépendances** : Phase 0, Phase 2  
**Livrable** : API complète documentée sur `/docs` (Swagger), WebSocket fonctionnel

---

### Phase 4 — Proxy Next.js (Jour 11)

**Objectif** : router toutes les requêtes frontend vers FastAPI via `/api/`.

| Tâche | Module | Critère de done |
|-------|--------|----------------|
| Implémenter routes proxy `/api/leads/[...path]` | `frontend/app/api/` | Proxy transparent OK |
| Implémenter routes proxy `/api/tags/[...path]` | `frontend/app/api/` | |
| Implémenter routes proxy `/api/categories/[...path]` | `frontend/app/api/` | |
| Implémenter routes proxy `/api/campaigns/[...path]` | `frontend/app/api/` | |
| Implémenter routes proxy `/api/pipeline/[...path]` | `frontend/app/api/` | |
| Configurer port 26000 dans `next.config.ts` | frontend | App accessible sur :26000 |

**Dépendances** : Phase 3  
**Livrable** : toutes les routes API accessibles via le port 26000

---

### Phase 5 — Frontend Dashboard + Leads (Jour 12–16)

**Objectif** : interface principale fonctionnelle.

| Tâche | Module | Critère de done |
|-------|--------|----------------|
| Layout (header, sidebar, navigation) | `components/layout/` | Navigation entre pages OK |
| Dashboard `/` (widgets, stats, live) | `app/page.tsx` | Tous les widgets affichent données réelles |
| Liste leads `/leads` (tableau + filtres) | `app/leads/page.tsx` | Filtres et pagination fonctionnels |
| Détail lead `/leads/[id]` | `app/leads/[id]/page.tsx` | Toutes les sections affichées |
| Ajout manuel `/leads/new` | `app/leads/new/page.tsx` | Lead créé en DB, redirect vers détail |
| Hook `useLeads.ts` (SWR) | `hooks/` | Fetching et cache fonctionnels |
| Hook `useWebSocket.ts` | `hooks/` | Événements live reçus dans le dashboard |

**Dépendances** : Phase 4  
**Livrable** : dashboard et gestion des leads entièrement fonctionnels

---

### Phase 6 — Frontend Tags + Catégories (Jour 17–19)

| Tâche | Module | Critère de done |
|-------|--------|----------------|
| Page tags `/tags` (CRUD complet) | `app/tags/page.tsx` | Créer, éditer, supprimer un tag |
| Composant `CategoryTree` (drag-and-drop) | `components/categories/` | Déplacer un nœud dans l'arbre |
| Page catégories `/categories` (CRUD) | `app/categories/page.tsx` | CRUD arborescence fonctionnel |
| Intégration tags sur détail lead | `app/leads/[id]/page.tsx` | Ajout/suppression tag inline |

**Dépendances** : Phase 5  
**Livrable** : gestion tags et catégories complète

---

### Phase 7 — Système Email (Jour 20–23)

| Tâche | Module | Critère de done |
|-------|--------|----------------|
| Implémenter `email/config.py` + `sender.py` | `backend/email/` | Email de test envoyé via ProtonMail |
| Implémenter `email/template.py` | `backend/email/` | Variables substituées correctement |
| Implémenter `email/campaign.py` + `rate_limiter.py` | `backend/email/` | Campagne envoyée, rate limit respecté |
| Implémenter `email/bounce_handler.py` | `backend/email/` | Bounces loggés en DB |
| Page campagnes `/campaigns` | `frontend/app/campaigns/` | Liste, création, détail fonctionnels |
| Éditeur de template | `components/campaigns/` | Aperçu live avec variables |
| Tests email (avec mock SMTP) | `tests/` | Envoi simulé OK |

**Dépendances** : Phase 3, Phase 5  
**Livrable** : campagnes email fonctionnelles de A à Z

---

### Phase 8 — Monitoring Pipeline (Jour 24–25)

| Tâche | Module | Critère de done |
|-------|--------|----------------|
| Page pipeline `/pipeline` | `frontend/app/pipeline/` | Statut live, contrôles fonctionnels |
| Vue logs live (WebSocket) | `components/pipeline/` | Logs affichés en temps réel |
| Gestion des jobs échoués (relance) | `components/pipeline/` | Relance fonctionnelle |
| Import CSV d'URLs | `components/pipeline/` | CSV parsé et jobs créés |

**Dépendances** : Phase 5  
**Livrable** : monitoring complet du pipeline depuis le dashboard

---

### Phase 9 — Polish, Tests et Docs (Jour 26–30)

| Tâche | Critère de done |
|-------|----------------|
| Tests de charge pipeline (1h de scraping réel) | KPIs atteints (≥ 60 leads/h) |
| Vérification règle 500 lignes (tous fichiers) | Aucun fichier > 500 lignes |
| Documentation complète (toutes catégories) | Tous les fichiers docs à jour |
| Sauvegardes automatiques DB | Backup toutes les 6h fonctionnel |
| Test accès externe port 26000 | Accessible depuis réseau externe |
| Checklist qualité complète | Tous les items cochés |

**Livrable** : MVP production-ready

---

## Dépendances entre phases

```
Phase 0 (Fondations)
    ↓
Phase 1 (Scraping) ──→ Phase 2 (Analyse)
                               ↓
                        Phase 3 (API FastAPI)
                               ↓
                        Phase 4 (Proxy Next.js)
                               ↓
                        Phase 5 (Dashboard + Leads)
                        ↙              ↘
               Phase 6                Phase 7
            (Tags + Catégories)      (Email)
                        ↘              ↙
                        Phase 8 (Pipeline)
                               ↓
                        Phase 9 (Polish + Tests)
```

---

## Critères de done — MVP complet

- [ ] Pipeline scraping tourne 24h sans intervention
- [ ] ≥ 1 500 leads générés en 24h de test
- [ ] Taux d'erreur scraping ≤ 5%
- [ ] API FastAPI : toutes les routes documentées et testées
- [ ] Webapp accessible sur le port 26000 (LAN + externe)
- [ ] Tous les filtres et la recherche fonctionnent
- [ ] Tags et catégories CRUD complet fonctionnel
- [ ] Au moins 1 campagne email envoyée avec succès via ProtonMail
- [ ] Aucun fichier > 500 lignes
- [ ] `ruff check` et `mypy` passent sans erreur
- [ ] Documentation à jour avec numéros de lignes
- [ ] Taux de couverture tests : ≥ 80% sur modules critiques

---

## Estimation de charge

| Phase | Durée estimée | Complexité |
|-------|--------------|-----------|
| 0 — Fondations | 1–2 jours | Faible |
| 1 — Scraping | 2–3 jours | Haute |
| 2 — Analyse | 1–2 jours | Moyenne |
| 3 — API FastAPI | 2–3 jours | Moyenne |
| 4 — Proxy Next.js | 0.5–1 jour | Faible |
| 5 — Dashboard + Leads | 3–5 jours | Haute |
| 6 — Tags + Catégories | 2–3 jours | Moyenne |
| 7 — Email | 3–4 jours | Haute |
| 8 — Pipeline Monitoring | 1–2 jours | Moyenne |
| 9 — Polish + Tests | 3–5 jours | Moyenne |
| **Total** | **~20–30 jours** | |

---

## Liens vers les fichiers de brainstorm

| Fichier | Contenu |
|---------|---------|
| [01-objectifs-kpi.md](01-objectifs-kpi.md) | KPIs, métriques de succès, risques |
| [02-pipeline-scraping.md](02-pipeline-scraping.md) | Architecture pipeline scraping |
| [03-analyse-leads.md](03-analyse-leads.md) | Scoring, enrichissement, segmentation |
| [04-gestion-db.md](04-gestion-db.md) | Modèle de données, tables, relations |
| [05-webapp-features.md](05-webapp-features.md) | Toutes les features webapp |
| [06-envoi-emails.md](06-envoi-emails.md) | Système email ProtonMail |
| [07-stack-technique.md](07-stack-technique.md) | Stack et justifications |
| [08-structure-projet.md](08-structure-projet.md) | Arborescence complète |
| [09-regles-dev.md](09-regles-dev.md) | Règles d'or de développement |

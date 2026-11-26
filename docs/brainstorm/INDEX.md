# LeadsQG — Index du Brainstorm

> Projet : **LeadsQG** — Système automatisé de génération et gestion de leads B2B  
> Date de création : 2026-03-12  
> Version : 1.0

---

## Vue d'ensemble

**LeadsQG** est un pipeline complet de scraping, d'analyse et de gestion de leads qui vise à traiter **3 000 à 4 000 sites par jour** pour générer **1 500+ leads qualifiés quotidiens**. Le projet s'appuie sur un backend Python (FastAPI + Playwright) et un frontend TypeScript (Next.js), exposé sur le port 26000.

---

## Fichiers du brainstorm

| # | Fichier | Description |
|---|---------|-------------|
| — | `INDEX.md` | Ce fichier — index général |
| — | `PLAN_GLOBAL.md` | Plan d'exécution global, phases MVP, dépendances |
| 01 | `01-objectifs-kpi.md` | Objectifs, KPIs, métriques de succès |
| 02 | `02-pipeline-scraping.md` | Architecture pipeline scraping : planificateur, workers, anti-ban |
| 03 | `03-analyse-leads.md` | Module analyse : scoring, enrichissement, segmentation |
| 04 | `04-gestion-db.md` | Modèle de données : tables, relations, migrations |
| 05 | `05-webapp-features.md` | Features webapp : dashboard, leads, tags, catégories, emails |
| 06 | `06-envoi-emails.md` | Système email ProtonMail : campagnes, templates, tracking |
| 07 | `07-stack-technique.md` | Stack technique finale et justifications |
| 08 | `08-structure-projet.md` | Arborescence complète du projet |
| 09 | `09-regles-dev.md` | Règles d'or de développement et conventions |

---

## Résumé des décisions clés

### Architecture
- **Backend** : Python pur (FastAPI, Playwright, SQLAlchemy, Celery/asyncio)
- **Frontend** : TypeScript, Next.js App Router, Tailwind CSS
- **DB** : SQLite (MVP) → PostgreSQL (scaling futur)
- **Communication** : REST + WebSocket via FastAPI, proxié par Next.js `/api/`

### Contraintes non négociables
- Max **500 lignes** par fichier de code
- **100% modulaire** — 1 feature = 1 module
- Exposition sur le **port 26000** (LAN + externe)
- **Documentation** à jour avec numéros de lignes
- Credentials ProtonMail dans `.env` uniquement

### Phases MVP (ordre)
1. DB + modèle de données
2. Pipeline scraping (Playwright workers)
3. Module d'analyse et scoring
4. API FastAPI (REST + WebSocket)
5. Frontend Next.js (dashboard + leads + tags + catégories)
6. Système email ProtonMail
7. Tests, docs, polish

---

## Statut global

| Phase | Statut |
|-------|--------|
| Brainstorm | ✅ Complet |
| Plan MVP | 🔲 À faire |
| Développement | 🔲 À faire |
| Tests | 🔲 À faire |
| Déploiement | 🔲 À faire |

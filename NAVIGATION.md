# Carte de la documentation — LeadNexus

Ce fichier sert de **point d’entrée** pour s’orienter dans les documents à la racine du dépôt et ceux liés à la **base de données** et à l’**avancement** du projet.

---

## Documents racine (ordre de lecture conseillé)

| Fichier | Rôle | Quand l’ouvrir |
|---------|------|----------------|
| [`README.md`](README.md) | Setup (backend, frontend, Bun), commandes, structure des dossiers, variables d’environnement | Installation, onboarding, « comment lancer » |
| [`PROJECT.md`](PROJECT.md) | Vision produit, périmètre MVP, hors périmètre, liens vers les docs détaillées | Comprendre *quoi* on construit |
| [`STATE.md`](STATE.md) | Jalons, backlog, charge & stabilité, **état actuel** (DB, features livrées) | Savoir *où on en est* et ce qui reste |
| [`CONTEXTE.md`](CONTEXTE.md) | Stack technique, réseau, espace membre, **DB prod**, décisions notables | Contexte technique pour décisions / agents |
| [`UX_BACKLOG.md`](UX_BACKLOG.md) | **Backlog UX** restant (Leads, tutoriels, navigation) — cases à cocher | Après l’analyse UX ; savoir ce qu’il reste à faire côté produit |
| **Ce fichier** (`NAVIGATION.md`) | Repères entre les documents ci-dessus | Retrouver rapidement le bon fichier |

---

## Base de données (migration PostgreSQL, sauvegardes)

| Document | Contenu |
|----------|---------|
| [`docs/database/README.md`](docs/database/README.md) | État PostgreSQL (prod), URL type, Alembic, rollback SQLite |
| [`docs/database/BACKUP.md`](docs/database/BACKUP.md) | `pg_dump`, export `.db` (`export_pg_to_sqlite.py`), restauration |
| [`docs/database/MIGRATION_POSTGRESQL_TODO.md`](docs/database/MIGRATION_POSTGRESQL_TODO.md) | Statut de la migration (phases faites), **dettes** restantes (`phone_eu_only`, etc.) |

Scripts utiles (depuis la racine du dépôt) :

- `python3 scripts/backup_db.py` — sauvegarde selon `DATABASE_URL` (PG ou SQLite)
- `python3 scripts/export_pg_to_sqlite.py -o …` — export PostgreSQL → fichier `.db`
- `python3 scripts/migrate_sqlite_to_postgres.py` / `restore_sqlite_to_postgres.py` — réimport SQLite → PG

Note agent (références courtes) : [`docs/agent-notes/database-postgresql-migration.md`](docs/agent-notes/database-postgresql-migration.md).

---

## Espace membre, déploiement, API

| Thème | Document |
|-------|----------|
| Rôles setter / closer / admin | [`docs/member/ROLES_ET_FEATURES_COMPLET.md`](docs/member/ROLES_ET_FEATURES_COMPLET.md) |
| WebSocket & Nginx | [`docs/deployment/websocket-sync-nginx.md`](docs/deployment/websocket-sync-nginx.md) |
| **504** Nginx + **dev** (`curl /health` bloque, reload uvicorn / SSE) | [`docs/deployment/504-GATEWAY-TIMEOUT.md`](docs/deployment/504-GATEWAY-TIMEOUT.md) |
| Référence API | [`docs/api/README.md`](docs/api/README.md) |
| Scraping | [`docs/backend/scraping.md`](docs/backend/scraping.md) |
| Vérification manuelle setters/closers | [`docs/verification/SETTERS_CLOSERS_CHECKLIST.md`](docs/verification/SETTERS_CLOSERS_CHECKLIST.md) |

---

## Mise à jour

Quand une évolution majeure touche le produit ou l’infra :

1. **`STATE.md`** — jalons, backlog, section « livré récemment » si besoin.
2. **`UX_BACKLOG.md`** — cocher les tâches UX livrées ou en ajouter si le backlog produit évolue.
3. **`CONTEXTE.md`** — décisions techniques ou stack si ça change.
4. **`PROJECT.md`** — seulement si le périmètre MVP / vision bouge.
5. **`README.md`** — setup ou commandes impactées.
6. **`docs/database/*`** — tout changement durable sur la DB, les backups ou les scripts.

---

*Dernière mise à jour : 2026-04-06 — session JWT glissante (`/auth/refresh`) + doc alignée (`STATE`, `CONTEXTE`, `README`).*

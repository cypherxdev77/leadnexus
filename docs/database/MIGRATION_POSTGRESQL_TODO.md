# Migration SQLite → PostgreSQL — statut (2026-04)

Objectif atteint : instance **PostgreSQL 16** sur le VPS (même cluster que d’autres projets), base **`leadnexus`**, utilisateur applicatif **`leadnexus`**, schéma **Alembic** + données migrées.

Référence exploitation : [`BACKUP.md`](BACKUP.md), [`README.md`](README.md).

---

## Phases (réalisées)

| Phase | Statut |
|-------|--------|
| 0 — Préparation | Fait — PG 16, `asyncpg`, backup SQLite avant manip |
| 1 — Infra | Fait — rôle + DB dédiés, pas d’impact sur `crmnexus` / autres DB |
| 2 — Code | Fait — `asyncpg`, `alembic/env.py` lit `DATABASE_URL`, `session.py` connect_args SQLite-only, `initial_schema` + correctifs colonnes (`primary_phone`, `primary_email`) |
| 3 — Données | Fait — [`scripts/migrate_sqlite_to_postgres.py`](../../scripts/migrate_sqlite_to_postgres.py) (`--dry-run`, flux lecture, `--truncate`) |
| 4 — Bascule | Fait — `backend/.env` → PostgreSQL ; `start.sh prod` peut utiliser `--workers N` si besoin |
| 5 — Sauvegardes | Doc — `backup_db.py` + `export_pg_to_sqlite.py` ; cron à paramétrer |

---

## Détail technique (références)

| Élément | Fichier / commande |
|---------|-------------------|
| Migrations | `backend/alembic/versions/` |
| Import données | `python3 scripts/migrate_sqlite_to_postgres.py --sqlite …` |
| Export `.db` | `python3 scripts/export_pg_to_sqlite.py -o …` |
| Restauration depuis `.db` | `python3 scripts/restore_sqlite_to_postgres.py --sqlite …` |
| Dépendances | `asyncpg`, `psycopg2-binary` (dev) pour scripts sync |

---

## Dettes / risques résiduels

1. **`phone_eu_only`** (`lead_repo`) : sous **SQLite**, fonction enregistrée `is_eu_phone_lead` (phonenumbers, formats nationaux + international). Sous **PostgreSQL**, filtre par préfixes E.164 UE (`services.eu_phone.EU_E164_PREFIXES_FOR_SQL`) — numéros **sans** « + » peuvent différer du comportement SQLite ; voir doc dans `eu_phone.py`.
2. **`init_db()`** : `create_all` + migrations SQLite ad hoc restent pour le **mode SQLite** ; en prod PG le schéma = **Alembic uniquement**.
3. **Tests CI** : pytest avec service Docker Postgres — optionnel.
4. **Snapshot cohérent** : pour une copie sans lignes orphelines (FK), **stopper l’API** ou migrer depuis un `.db` figé (`backup_db.py`).

---

## Rollback

1. `DATABASE_URL=sqlite+aiosqlite:///./data/leadsqg.db` dans `backend/.env`
2. Redémarrer uvicorn. Le fichier `backend/data/leadsqg.db` est conservé sur le serveur.

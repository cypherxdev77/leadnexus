# Base de données — documentation LeadNexus

**Repère racine** : voir aussi [`NAVIGATION.md`](../../NAVIGATION.md) dans le dépôt (carte des documents + liens migration / backup).

| Document | Contenu |
|----------|---------|
| [BACKUP.md](BACKUP.md) | Sauvegardes (`backup_db.py`), export `.db` depuis Postgres, restauration. |
| [MIGRATION_POSTGRESQL_TODO.md](MIGRATION_POSTGRESQL_TODO.md) | Historique migration SQLite → PostgreSQL (phases cochées) + dettes résiduelles. |

**État courant (prod / VPS)** : **PostgreSQL 16** sur `127.0.0.1:5432`, base **`leadnexus`**, utilisateur applicatif dédié **`leadnexus`** (pas le superuser `postgres`). URL dans `backend/.env` :

`DATABASE_URL=postgresql+asyncpg://leadnexus:MOT_DE_PASSE@127.0.0.1:5432/leadnexus`

**Rollback SQLite** : conserver `backend/data/leadsqg.db` et repasser `DATABASE_URL=sqlite+aiosqlite:///./data/leadsqg.db` (une seule instance écrivain avec SQLite).

**Schéma** : migrations [Alembic](../../backend/alembic/) (`cd backend && alembic upgrade head`). Données initiales migrées via `scripts/migrate_sqlite_to_postgres.py` (voir BACKUP.md pour snapshot cohérent).

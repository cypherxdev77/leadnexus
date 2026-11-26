# Sauvegarde de la base LeadNexus

Sauvegardes **à la demande** via le dépôt (sans dépendre d’un cron obligatoire pour le dev).

## Script principal (`pg_dump` ou copie SQLite)

| Fichier | Rôle |
|---------|------|
| [`scripts/backup_db.py`](../../scripts/backup_db.py) | SQLite : `backup()` API. PostgreSQL : `pg_dump -Fc`. |
| [`scripts/backup_db.sh`](../../scripts/backup_db.sh) | Wrapper shell (`python3 scripts/backup_db.py`). |

### PostgreSQL (configuration actuelle en prod)

Prérequis : client PostgreSQL installé (`pg_dump` dans le `PATH`).

```bash
cd /chemin/vers/LeadNexus
export DATABASE_URL="postgresql+asyncpg://leadnexus:VOTRE_MOT_DE_PASSE@127.0.0.1:5432/leadnexus"
python3 scripts/backup_db.py
```

Sortie : `data/backups/leadsqg_pg_YYYYMMDD_HHMMSS.dump` (format custom `-Fc`).

Restauration typique :

```bash
pg_restore -d leadnexus --clean --if-exists -Fc data/backups/leadsqg_pg_....dump
```

(Ajuster base cible, rôle et options selon votre politique.)

### Export PostgreSQL → fichier `.db` (SQLite)

Pour un **fichier unique** inspectable hors cluster (outils SQLite, copie locale) :

```bash
export DATABASE_URL="postgresql+asyncpg://leadnexus:...@127.0.0.1:5432/leadnexus"
python3 scripts/export_pg_to_sqlite.py -o data/backups/leadnexus_export.db
```

Réimport vers Postgres (vide les tables applicatives puis copie) :

```bash
export DATABASE_URL="postgresql+asyncpg://..."
python3 scripts/restore_sqlite_to_postgres.py --sqlite data/backups/leadnexus_export.db
```

Équivalent : `python3 scripts/migrate_sqlite_to_postgres.py --truncate --sqlite …`.

### SQLite (rollback / dev)

Si `DATABASE_URL` pointe encore vers SQLite :

```bash
python3 scripts/backup_db.py
```

Sortie : `data/backups/leadsqg_sqlite_YYYYMMDD_HHMMSS.db`. Copie via `sqlite3.Connection.backup()` (OK avec WAL).

### Cohérence des données (migration / grosse copie)

Avant `migrate_sqlite_to_postgres` ou `export_pg_to_sqlite` sur une base **vivante**, **arrêter** l’API (uvicorn) et les tâches qui écrivent en SQLite, ou partir d’un **snapshot** :

`python3 scripts/backup_db.py` puis `--sqlite data/backups/….db` sur le fichier figé.

### Variables d’environnement

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | Si absent, lecture de `backend/.env` (`DATABASE_URL=...`). |
| `BACKUP_DIR` | Répertoire des sauvegardes (défaut : `data/backups/` à la racine du dépôt). |

### Lister les sauvegardes récentes

```bash
python3 scripts/backup_db.py --list
```

## Automatisation (optionnel)

Exemple cron (root ou utilisateur dédié), sauvegarde quotidienne 2h du matin :

```cron
0 2 * * * cd /opt/leadnexus && BACKUP_DIR=/var/backups/leadnexus /usr/bin/python3 scripts/backup_db.py >> /var/log/leadnexus-backup.log 2>&1
```

## Fichiers ignorés par Git

Le dossier `data/` est en grande partie ignoré (voir `.gitignore`) : les backups **ne doivent pas** être commités.

## Voir aussi

- Plan migration Postgres : [`MIGRATION_POSTGRESQL_TODO.md`](MIGRATION_POSTGRESQL_TODO.md)
- Résolution du chemin SQLite pour scripts : [`scripts/sqlite_path.py`](../../scripts/sqlite_path.py)

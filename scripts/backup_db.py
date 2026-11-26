#!/usr/bin/env python3
"""
Sauvegarde la base LeadNexus à la demande (SQLite ou PostgreSQL).

  - SQLite : copie via sqlite3.Connection.backup() (sûr avec l’app en cours d’exécution, WAL).
  - PostgreSQL : pg_dump (format custom -Fc) — nécessite le client `pg_dump` sur la machine.

Variables :
  DATABASE_URL — sinon lecture de backend/.env (clé DATABASE_URL).
  BACKUP_DIR   — répertoire de sortie (défaut : <dépôt>/data/backups).

Usage :
  python3 scripts/backup_db.py
  python3 scripts/backup_db.py --list
  BACKUP_DIR=/chemin/vers/backups python3 scripts/backup_db.py
"""
from __future__ import annotations

import argparse
import os
import shutil
import sqlite3
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path


_REPO_ROOT = Path(__file__).resolve().parent.parent
_SCRIPTS = _REPO_ROOT / "scripts"
if str(_SCRIPTS) not in sys.path:
    sys.path.insert(0, str(_SCRIPTS))
from sqlite_path import resolve_sqlite_db_path  # noqa: E402


def _load_database_url_from_backend_env() -> str | None:
    env_file = _REPO_ROOT / "backend" / ".env"
    if not env_file.is_file():
        return None
    for raw in env_file.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, val = line.partition("=")
        if key.strip() != "DATABASE_URL":
            continue
        return val.strip().strip('"').strip("'")
    return None


def _database_url() -> str:
    u = (os.environ.get("DATABASE_URL") or "").strip()
    if u:
        return u
    from_env = _load_database_url_from_backend_env()
    if from_env:
        return from_env
    return "sqlite+aiosqlite:///./data/leadsqg.db"


def _sqlite_file_path(url: str) -> Path | None:
    os.environ["DATABASE_URL"] = url
    p = resolve_sqlite_db_path()
    return p if p.is_file() else None


def _pg_sync_url(url: str) -> str:
    """postgresql+asyncpg:// → postgresql:// pour pg_dump (libpq)."""
    u = url.strip()
    for prefix in ("postgresql+asyncpg://", "postgresql+psycopg://", "postgresql+psycopg2://"):
        if u.startswith(prefix):
            return "postgresql://" + u[len(prefix) :]
    return u


def _backup_sqlite(dst: Path, src: Path) -> None:
    src_conn = sqlite3.connect(str(src))
    try:
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst_conn = sqlite3.connect(str(dst))
        try:
            src_conn.backup(dst_conn)
        finally:
            dst_conn.close()
    finally:
        src_conn.close()


def _backup_postgres(dst_base: Path, sync_url: str) -> Path:
    exe = shutil.which("pg_dump")
    if not exe:
        raise RuntimeError(
            "pg_dump introuvable dans le PATH. Installez le client PostgreSQL "
            "(ex. apt install postgresql-client)."
        )
    out = dst_base.with_suffix(".dump")
    cmd = [exe, "-Fc", "--no-owner", "--file", str(out), sync_url]
    subprocess.run(cmd, check=True, capture_output=True, text=True)
    return out


def main() -> int:
    parser = argparse.ArgumentParser(description="Sauvegarde SQLite ou PostgreSQL (LeadNexus).")
    parser.add_argument(
        "--list",
        action="store_true",
        help="Lister les sauvegardes dans BACKUP_DIR sans en créer une nouvelle.",
    )
    args = parser.parse_args()

    backup_root = Path(os.environ.get("BACKUP_DIR", str(_REPO_ROOT / "data" / "backups"))).resolve()
    backup_root.mkdir(parents=True, exist_ok=True)

    if args.list:
        rows = sorted(backup_root.glob("*"), key=lambda p: p.stat().st_mtime, reverse=True)
        for p in rows[:50]:
            st = p.stat()
            ts = datetime.fromtimestamp(st.st_mtime, tz=timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
            print(f"{st.st_size:>12}  {ts}  {p.name}")
        if not rows:
            print("(aucun fichier)")
        return 0

    url = _database_url()
    ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")

    if "sqlite" in url.lower():
        src = _sqlite_file_path(url)
        if not src or not src.is_file():
            print(f"Fichier SQLite introuvable (DATABASE_URL={url!r}).", file=sys.stderr)
            return 1
        dst = backup_root / f"leadsqg_sqlite_{ts}.db"
        _backup_sqlite(dst, src)
        print(dst)
        return 0

    if "postgresql" in url.lower():
        sync = _pg_sync_url(url)
        dst_base = backup_root / f"leadsqg_pg_{ts}"
        out = _backup_postgres(dst_base, sync)
        print(out)
        return 0

    print(f"Schéma DATABASE_URL non pris en charge pour la sauvegarde : {url!r}", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())

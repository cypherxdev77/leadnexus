#!/usr/bin/env python3
"""
Réimporte un fichier .db SQLite vers PostgreSQL : TRUNCATE des tables applicatives puis copie.

Équivalent à :
  DATABASE_URL=postgresql+asyncpg://... \\
    python3 scripts/migrate_sqlite_to_postgres.py --truncate --sqlite /chemin/fichier.db

Usage :
  DATABASE_URL=postgresql+asyncpg://user:pass@127.0.0.1:5432/leadnexus \\
    python3 scripts/restore_sqlite_to_postgres.py --sqlite data/backups/snapshot.db
"""
from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path

_REPO = Path(__file__).resolve().parent.parent


def main() -> int:
    parser = argparse.ArgumentParser(description="Restaurer un .db SQLite vers PostgreSQL.")
    parser.add_argument(
        "--sqlite",
        type=Path,
        required=True,
        help="Fichier SQLite source (.db).",
    )
    parser.add_argument("--batch-size", type=int, default=3000)
    args = parser.parse_args()
    src = args.sqlite.resolve()
    if not src.is_file():
        print(f"Fichier introuvable : {src}", file=sys.stderr)
        return 1

    migrate = _REPO / "scripts" / "migrate_sqlite_to_postgres.py"
    cmd = [
        sys.executable,
        str(migrate),
        "--truncate",
        "--sqlite",
        str(src),
        "--batch-size",
        str(args.batch_size),
    ]
    return subprocess.call(cmd, cwd=str(_REPO))


if __name__ == "__main__":
    raise SystemExit(main())

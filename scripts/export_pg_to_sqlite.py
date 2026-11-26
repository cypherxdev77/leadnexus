#!/usr/bin/env python3
"""
Exporte PostgreSQL → fichier SQLite (.db) pour archivage / analyse locale.

Lit DATABASE_URL (postgresql+asyncpg://…) et écrit un nouveau fichier SQLite
avec le même schéma (SQLAlchemy Base.metadata.create_all) et les données
dans l’ordre des FK (voir migrate_sqlite_to_postgres.COPY_ORDER).

Usage :
  DATABASE_URL=postgresql+asyncpg://... python3 scripts/export_pg_to_sqlite.py -o data/backups/leadnexus_export.db
"""
from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

_REPO = Path(__file__).resolve().parent.parent
_SCRIPTS = _REPO / "scripts"
_BACKEND = _REPO / "backend"
for p in (_SCRIPTS, _BACKEND):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

from sqlalchemy import create_engine, insert, select, text
from sqlalchemy.orm import Session

from db.base import Base
import db.models  # noqa: F401 — enregistre les modèles

from migrate_sqlite_to_postgres import COPY_ORDER, load_pg_sync_url, row_dict


def main() -> int:
    parser = argparse.ArgumentParser(description="Export PostgreSQL → SQLite (.db).")
    parser.add_argument(
        "-o",
        "--out",
        type=Path,
        required=True,
        help="Chemin du fichier .db à créer (écrasé s’il existe).",
    )
    parser.add_argument("--batch-size", type=int, default=3000)
    args = parser.parse_args()

    out = args.out.resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    if out.is_file():
        out.unlink()

    os.environ.setdefault("DATABASE_URL", os.environ.get("DATABASE_URL", ""))
    pg_url = load_pg_sync_url()
    sqlite_url = f"sqlite:///{out}"

    sqlite_engine = create_engine(sqlite_url, echo=False)
    pg_engine = create_engine(pg_url, echo=False)

    Base.metadata.create_all(sqlite_engine)

    with Session(pg_engine) as pg_sess, sqlite_engine.begin() as sqlite_conn:
        sqlite_conn.execute(text("PRAGMA foreign_keys=OFF"))
        total = 0
        for model in COPY_ORDER:
            table = model.__table__
            stmt = select(model).execution_options(stream_results=True, yield_per=args.batch_size)
            buf: list[dict] = []
            n = 0
            for row in pg_sess.scalars(stmt):
                buf.append(row_dict(model, row))
                if len(buf) >= args.batch_size:
                    sqlite_conn.execute(insert(table), buf)
                    n += len(buf)
                    buf.clear()
            if buf:
                sqlite_conn.execute(insert(table), buf)
                n += len(buf)
            total += n
            print(f"  {model.__tablename__}: {n} lignes")
        sqlite_conn.execute(text("PRAGMA foreign_keys=ON"))

    print(f"Total : {total} lignes → {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

#!/usr/bin/env python3
"""
Analyse générale de la base SQLite LeadNexus : taille, tables, volumétrie, schéma léger.

Usage (stdlib uniquement, pas besoin de venv backend) :
  python3 scripts/analyze_db.py
  python3 scripts/analyze_db.py --db /chemin/vers/leadsqg.db

Depuis backend/ (sans activer de venv) :
  python ../scripts/analyze_db.py

Avec uv dans backend/ : uv run python ../scripts/analyze_db.py

Variables : DATABASE_URL ou fichier backend/.env (clé DATABASE_URL).
"""
from __future__ import annotations

import argparse
import sqlite3
import sys
from pathlib import Path

_SCRIPT_DIR = Path(__file__).resolve().parent
if str(_SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPT_DIR))

from sqlite_path import resolve_sqlite_db_path


def _human_bytes(n: int) -> str:
    if n < 1024:
        return f"{n} o"
    x = float(n)
    for unit in ("Ko", "Mo", "Go"):
        x /= 1024.0
        if x < 1024.0 or unit == "Go":
            return f"{x:.2f} {unit}"
    return f"{x:.2f} Go"


def _fmt_int(n: int) -> str:
    return f"{n:,}".replace(",", " ")


def main() -> int:
    ap = argparse.ArgumentParser(description="Analyse globale de la base SQLite LeadNexus")
    ap.add_argument("--db", help="Chemin absolu vers le fichier .db")
    ap.add_argument("--schema", action="store_true", help="Afficher PRAGMA table_info pour chaque table")
    args = ap.parse_args()

    db_path: Path = resolve_sqlite_db_path(args.db)
    if not db_path.is_file():
        print(f"Base introuvable : {db_path}", file=sys.stderr)
        print("Utilisez --db ou placez data/leadsqg.db (depuis backend/) ou définissez DATABASE_URL.", file=sys.stderr)
        return 1

    size_o = db_path.stat().st_size
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()

    cur.execute("PRAGMA integrity_check")
    integrity = cur.fetchone()[0]

    cur.execute("PRAGMA page_count")
    page_count = cur.fetchone()[0]
    cur.execute("PRAGMA page_size")
    page_size = cur.fetchone()[0]
    cur.execute("SELECT sqlite_version()")
    sqlite_ver = cur.fetchone()[0]

    print("=== LeadNexus — analyse base SQLite ===\n")
    print(f"Fichier      : {db_path}")
    print(f"Taille disque: {_human_bytes(size_o)} ({_fmt_int(size_o)} octets)")
    print(f"SQLite       : {sqlite_ver}")
    print(f"Pages        : {_fmt_int(page_count)} × {page_size} o ≈ {_fmt_int(page_count * page_size)} o (logique)")
    print(f"Intégrité    : {integrity}\n")

    cur.execute(
        """
        SELECT name FROM sqlite_master
        WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
        ORDER BY name
        """
    )
    tables = [row[0] for row in cur.fetchall()]
    if not tables:
        print("Aucune table utilisateur.")
        conn.close()
        return 0

    print("--- Tables et lignes ---")
    total_rows = 0
    for name in tables:
        cur.execute(f'SELECT COUNT(*) AS c FROM "{name}"')
        n = cur.fetchone()[0]
        total_rows += n
        cur.execute(f'PRAGMA table_info("{name}")')
        ncols = len(cur.fetchall())
        print(f"  {_fmt_int(n):>12}  lignes  {ncols} cols  {name}")

    print(f"\n  Total approximatif : {_fmt_int(total_rows)} lignes (somme des comptages par table)\n")

    if args.schema:
        print("--- Schéma (PRAGMA table_info) ---\n")
        for name in tables:
            cur.execute(f'PRAGMA table_info("{name}")')
            rows = cur.fetchall()
            print(f"[{name}]")
            for r in rows:
                cid, cname, ctype, notnull, default, pk = r
                nn = "NOT NULL" if notnull else "NULL ok"
                pk_s = " PK" if pk else ""
                d = f" default={default!r}" if default is not None else ""
                print(f"  {cname}: {ctype or '?'} {nn}{pk_s}{d}")
            print()

    cur.execute("SELECT name FROM sqlite_master WHERE type='index' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    idx = [row[0] for row in cur.fetchall()]
    print(f"--- Index ({len(idx)}) ---")
    for i in idx[:40]:
        print(f"  {i}")
    if len(idx) > 40:
        print(f"  … et {len(idx) - 40} autres")

    conn.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

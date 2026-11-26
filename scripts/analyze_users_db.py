#!/usr/bin/env python3
"""
Analyse ciblée sur la table `users` : volumétrie, métadonnées de hash (sans afficher les secrets).

Usage (stdlib uniquement, pas besoin de venv backend) :
  python3 scripts/analyze_users_db.py
  python3 scripts/analyze_users_db.py --db /chemin/vers/leadsqg.db

Depuis backend/ : python ../scripts/analyze_users_db.py
Avec uv dans backend/ : uv run python ../scripts/analyze_users_db.py

Les mots de passe ne sont jamais imprimés (seulement longueur du hash si colonne présente).
"""
from __future__ import annotations

import argparse
import sqlite3
import sys
from datetime import datetime, timezone
from pathlib import Path

_SCRIPT_DIR = Path(__file__).resolve().parent
if str(_SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPT_DIR))

from sqlite_path import resolve_sqlite_db_path


def _fmt_dt(raw: str | None) -> str:
    if raw is None:
        return "—"
    return raw


def main() -> int:
    ap = argparse.ArgumentParser(description="Analyse des utilisateurs en base SQLite LeadNexus")
    ap.add_argument("--db", help="Chemin absolu vers le fichier .db")
    args = ap.parse_args()

    db_path: Path = resolve_sqlite_db_path(args.db)
    if not db_path.is_file():
        print(f"Base introuvable : {db_path}", file=sys.stderr)
        print("Utilisez --db ou placez data/leadsqg.db (depuis backend/) ou définissez DATABASE_URL.", file=sys.stderr)
        return 1

    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()

    cur.execute(
        """
        SELECT name FROM sqlite_master
        WHERE type = 'table' AND name = 'users'
        """
    )
    if not cur.fetchone():
        print(f"Table `users` absente dans {db_path}")
        conn.close()
        return 1

    cur.execute('PRAGMA table_info("users")')
    pragma_rows = cur.fetchall()
    col_names = [r[1] for r in pragma_rows]
    print("=== LeadNexus — utilisateurs (table `users`) ===\n")
    print(f"Base : {db_path}\n")
    print("--- Colonnes ---")
    for r in pragma_rows:
        cid, name, ctype, notnull, default, pk = r
        flags = []
        if pk:
            flags.append("PK")
        if notnull:
            flags.append("NOT NULL")
        fl = f" ({', '.join(flags)})" if flags else ""
        print(f"  {name}: {ctype or '?'}{fl}")

    cur.execute('SELECT COUNT(*) FROM users')
    n_users = cur.fetchone()[0]
    print(f"\nNombre d'utilisateurs : {n_users}\n")

    if n_users == 0:
        conn.close()
        return 0

    safe_cols = [c for c in col_names if c != "password_hash"]
    select_list = ", ".join(f'"{c}"' for c in safe_cols)
    has_hash = "password_hash" in col_names

    if has_hash:
        cur.execute(f"SELECT {select_list}, length(password_hash) AS _hash_len FROM users ORDER BY id")
    else:
        cur.execute(f"SELECT {select_list} FROM users ORDER BY id")

    rows = cur.fetchall()
    print("--- Détail (sans mot de passe) ---")
    for row in rows:
        d = dict(row)
        hlen = d.pop("_hash_len", None)
        parts = [f"id={d.get('id')}", f"email={d.get('email')!r}", f"name={d.get('name')!r}"]
        if "avatar_url" in d:
            av = d.get("avatar_url")
            parts.append(f"avatar={'oui' if av else 'non'}")
        if "created_at" in d:
            parts.append(f"created={_fmt_dt(d.get('created_at'))}")
        if "updated_at" in d:
            parts.append(f"updated={_fmt_dt(d.get('updated_at'))}")
        extra = [f"{k}={v!r}" for k, v in d.items() if k not in ("id", "email", "name", "avatar_url", "created_at", "updated_at")]
        if extra:
            parts.extend(extra)
        line = " | ".join(parts)
        if hlen is not None:
            line += f" | hash_len={hlen}"
        print(f"  {line}")

    if has_hash and n_users:
        cur.execute(
            """
            SELECT MIN(length(password_hash)), MAX(length(password_hash)), AVG(length(password_hash))
            FROM users
            """
        )
        mn, mx, av = cur.fetchone()
        print("\n--- Statistiques hash (bcrypt/longueur) ---")
        print(f"  longueur min / max / moy : {mn} / {mx} / {av:.1f}")

    if "created_at" in col_names:
        cur.execute(
            """
            SELECT MIN(created_at), MAX(created_at) FROM users WHERE created_at IS NOT NULL
            """
        )
        r = cur.fetchone()
        if r[0] is not None:
            print("\n--- Plage temporelle (created_at) ---")
            print(f"  premier compte : {r[0]}")
            print(f"  dernier compte : {r[1]}")

    conn.close()
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
    print(f"\n(Extrait le {now})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

"""
Résolution du fichier SQLite LeadNexus pour les scripts hors FastAPI.

Priorité : --db explicite → DATABASE_URL → fichiers connus (data/leadsqg.db).
"""
from __future__ import annotations

import os
import re
from pathlib import Path


def _parse_database_url(env_value: str) -> Path | None:
    env_value = env_value.strip()
    if not env_value:
        return None
    m = re.match(r"sqlite(?:\+aiosqlite)?:///(.+)", env_value)
    if not m:
        return None
    p = m.group(1).strip()
    if p.startswith("./"):
        p = p[2:]
    return Path(p).resolve()


def _try_load_backend_env() -> None:
    backend_env = Path(__file__).resolve().parent.parent / "backend" / ".env"
    if not backend_env.is_file():
        return
    for raw in backend_env.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, val = line.partition("=")
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key == "DATABASE_URL" and val:
            os.environ.setdefault("DATABASE_URL", val)
            return


def resolve_sqlite_db_path(explicit: str | None = None) -> Path:
    if explicit:
        return Path(explicit).resolve()

    _try_load_backend_env()
    from_env = _parse_database_url(os.environ.get("DATABASE_URL", ""))
    if from_env and from_env.is_file():
        return from_env

    cwd = Path.cwd()
    for rel in ("data/leadsqg.db", "backend/data/leadsqg.db"):
        cand = (cwd / rel).resolve()
        if cand.is_file():
            return cand

    return (cwd / "data/leadsqg.db").resolve()


if __name__ == "__main__":
    import sys

    explicit = sys.argv[1] if len(sys.argv) > 1 else None
    print(resolve_sqlite_db_path(explicit))

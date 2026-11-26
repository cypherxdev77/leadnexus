#!/usr/bin/env python3
"""
Supprime un compte applicatif par adresse email (même fichier SQLite que l'API).

N'utilise pas SQLAlchemy async ni ``aiosqlite`` : uniquement la bibliothèque standard
``sqlite3``, pour pouvoir lancer le script avec le Python système sans venv.

Ne charge **pas** ``app.config`` (pas de dépendance à ``pydantic-settings``) : lecture
des mêmes fichiers ``.env`` que l'API (backend/.env, backend/.env.secrets, racine/.env).

Usage (depuis le dossier backend) ::
    python scripts/delete_user_by_email.py utilisateur@example.com
    python scripts/delete_user_by_email.py -y utilisateur@example.com
    python scripts/delete_user_by_email.py --dry-run utilisateur@example.com

Variables : ``DATABASE_URL`` (fichiers .env ou variable d'environnement).
"""
from __future__ import annotations

import argparse
import os
import sqlite3
import sys
from pathlib import Path

_BACKEND = Path(__file__).resolve().parent.parent
_REPO_ROOT = _BACKEND.parent

_AVATARS_DIR = _BACKEND / "static" / "avatars"

_ENV_PATHS = (
    _BACKEND / ".env",
    _BACKEND / ".env.secrets",
    _REPO_ROOT / ".env",
)


def _parse_env_file(path: Path) -> dict[str, str]:
    out: dict[str, str] = {}
    if not path.is_file():
        return out
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, val = line.partition("=")
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key:
            out[key] = val
    return out


def _database_url_from_env_files() -> str:
    merged: dict[str, str] = {}
    for p in _ENV_PATHS:
        merged.update(_parse_env_file(p))
    return (
        (os.environ.get("DATABASE_URL") or os.environ.get("database_url") or "").strip()
        or merged.get("DATABASE_URL", "").strip()
        or merged.get("database_url", "").strip()
        or "sqlite+aiosqlite:///./data/leadsqg.db"
    )


def _sqlite_path_from_database_url(raw: str) -> Path:
    u = raw.strip()
    if not u.lower().startswith("sqlite"):
        print(
            f"Ce script attend une base SQLite dans DATABASE_URL. Reçu : {raw!r}",
            file=sys.stderr,
        )
        raise SystemExit(2)
    for prefix in ("sqlite+aiosqlite:///", "sqlite:///"):
        if u.startswith(prefix):
            path_str = u[len(prefix) :]
            break
    else:
        print(f"Format DATABASE_URL non reconnu : {raw!r}", file=sys.stderr)
        raise SystemExit(2)
    if not path_str or path_str == ":memory:":
        print("Base SQLite en mémoire : ce script ne peut pas la modifier ainsi.", file=sys.stderr)
        raise SystemExit(2)
    p = Path(path_str)
    if not p.is_absolute():
        p = (_BACKEND / p).resolve()
    return p


def _cleanup_avatar_files(user_id: int) -> None:
    if not _AVATARS_DIR.is_dir():
        return
    for path in _AVATARS_DIR.glob(f"{user_id}.*"):
        try:
            path.unlink()
            print(f"Fichier avatar supprimé : {path.name}")
        except OSError as e:
            print(f"Avertissement : impossible de supprimer {path} : {e}", file=sys.stderr)


def run(
    email: str,
    *,
    yes: bool,
    dry_run: bool,
    force_last: bool,
) -> int:
    email_norm = email.lower().strip()
    if not email_norm or "@" not in email_norm:
        print("Erreur : email invalide.", file=sys.stderr)
        return 2

    db_path = _sqlite_path_from_database_url(_database_url_from_env_files())
    if not db_path.is_file():
        print(f"Fichier base introuvable : {db_path}", file=sys.stderr)
        return 2

    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    try:
        total = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        row = conn.execute(
            "SELECT id, email, name, role FROM users WHERE lower(email) = ?",
            (email_norm,),
        ).fetchone()

        if row is None:
            print(f"Aucun utilisateur avec l'email « {email_norm} ».", file=sys.stderr)
            return 1

        uid = row["id"]
        role = row["role"] if "role" in row.keys() else "member"
        print(f"Cible : id={uid} email={row['email']} name={row['name']!r} role={role}")
        if total <= 1 and not force_last:
            print(
                "Refus : c'est le seul compte dans la base. "
                "Créez un autre administrateur ou utilisez --force-last pour forcer la suppression.",
                file=sys.stderr,
            )
            return 3

        if dry_run:
            print("(dry-run — rien n'a été supprimé)")
            return 0

        if not yes:
            try:
                reply = input("Supprimer définitivement ce compte ? [y/N] ").strip().lower()
            except EOFError:
                print("Annulé.", file=sys.stderr)
                return 4
            if reply not in ("y", "yes", "o", "oui"):
                print("Annulé.")
                return 4

        conn.execute("DELETE FROM users WHERE id = ?", (uid,))
        conn.commit()
    finally:
        conn.close()

    _cleanup_avatar_files(uid)
    print(f"Compte supprimé : {email_norm}")
    return 0


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Supprime un utilisateur par email (LeadNexus / SQLite, sans aiosqlite)."
    )
    parser.add_argument("email", help="Adresse email du compte à supprimer")
    parser.add_argument(
        "-y",
        "--yes",
        action="store_true",
        help="Ne pas demander de confirmation",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Afficher la cible sans supprimer",
    )
    parser.add_argument(
        "--force-last",
        action="store_true",
        help="Autoriser la suppression du dernier compte restant dans la base",
    )
    args = parser.parse_args()
    code = run(
        args.email,
        yes=args.yes,
        dry_run=args.dry_run,
        force_last=args.force_last,
    )
    raise SystemExit(code)


if __name__ == "__main__":
    main()

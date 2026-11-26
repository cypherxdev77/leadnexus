#!/usr/bin/env python3
"""
Copie les données SQLite → PostgreSQL (schéma déjà appliqué via Alembic).

Prérequis : DATABASE_URL=postgresql+asyncpg://... (ou sync psycopg2) vers la DB cible vide
(après `alembic upgrade head`).

Usage :
  cd LeadNexus && python3 scripts/migrate_sqlite_to_postgres.py --dry-run
  python3 scripts/migrate_sqlite_to_postgres.py --sqlite backend/data/leadsqg.db
  python3 scripts/migrate_sqlite_to_postgres.py --truncate   # vide les tables PG avant copie

Cohérence FK : arrêter l’API et les écritures SQLite, ou migrer depuis un snapshot
(`python3 scripts/backup_db.py` puis --sqlite data/backups/….db).
"""
from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

_REPO = Path(__file__).resolve().parent.parent
_BACKEND = _REPO / "backend"
if str(_BACKEND) not in sys.path:
    sys.path.insert(0, str(_BACKEND))

_SCRIPTS = _REPO / "scripts"
if str(_SCRIPTS) not in sys.path:
    sys.path.insert(0, str(_SCRIPTS))

from sqlalchemy import create_engine, exists, func, insert, select, text
from sqlalchemy.orm import Session

from db.models.ai_analysis import AiAnalysis
from db.models.category import Category
from db.models.email_campaign import EmailCampaign, EmailSend
from db.models.lead import Lead, LeadTag
from db.models.lead_appointment import LeadAppointment
from db.models.lead_status_event import LeadStatusEvent
from db.models.member_classement import MemberClassementActivityLog, MemberLeadClassification
from db.models.sales_script import SalesScript
from db.models.scrape_job import ScrapeJob
from db.models.tag import Tag
from db.models.task import Task
from db.models.user import User
from db.models.user_performance import PrometteurProductivityEvent, UserPerformance


def _async_pg_to_sync(url: str) -> str:
    u = url.strip()
    for prefix in ("postgresql+asyncpg://", "postgresql+psycopg://", "postgresql+psycopg2://"):
        if u.startswith(prefix):
            return "postgresql+psycopg2://" + u[len(prefix) :]
    if u.startswith("postgresql://"):
        return "postgresql+psycopg2://" + u[len("postgresql://") :]
    raise ValueError(f"URL PostgreSQL non reconnue : {url!r}")


def load_pg_sync_url() -> str:
    u = (os.environ.get("DATABASE_URL") or "").strip()
    if u and "postgresql" in u.lower():
        return _async_pg_to_sync(u)
    env_file = _BACKEND / ".env"
    if env_file.is_file():
        for raw in env_file.read_text(encoding="utf-8").splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, val = line.partition("=")
            if key.strip() == "DATABASE_URL":
                v = val.strip().strip('"').strip("'")
                if v and "postgresql" in v.lower():
                    return _async_pg_to_sync(v)
    raise SystemExit(
        "Définir DATABASE_URL=postgresql+asyncpg://user:pass@127.0.0.1:5432/leadnexus "
        "(ou l’ajouter dans backend/.env)."
    )


def _sqlite_url(path: Path) -> str:
    return f"sqlite:///{path.resolve()}"


# Ordre respectant les clés étrangères (parents en dernier pour TRUNCATE : enfants d’abord).
_TRUNCATE_ORDER = [
    "prometteur_productivity_events",
    "member_classement_activity",
    "lead_status_events",
    "lead_appointments",
    "email_sends",
    "ai_analyses",
    "tasks",
    "scrape_jobs",
    "lead_tags",
    "member_lead_classifications",
    "user_performance",
    "leads",
    "email_campaigns",
    "sales_scripts",
    "tags",
    "categories",
    "users",
]

# Ordre d’insertion (parents avant enfants) — réutilisé par export_pg_to_sqlite.py.
COPY_ORDER: list = [
    User,
    Category,
    Tag,
    SalesScript,
    EmailCampaign,
    Lead,
    LeadTag,
    ScrapeJob,
    EmailSend,
    AiAnalysis,
    Task,
    MemberLeadClassification,
    MemberClassementActivityLog,
    LeadStatusEvent,
    LeadAppointment,
    UserPerformance,
    PrometteurProductivityEvent,
]


def row_dict(model_cls, row) -> dict:
    return {c.name: getattr(row, c.name) for c in model_cls.__table__.columns}


def _reset_sequence(conn, table: str, pk: str = "id") -> None:
    seq = conn.execute(text(f"SELECT pg_get_serial_sequence(:t, :pk)"), {"t": table, "pk": pk}).scalar()
    if not seq:
        return
    mx = conn.execute(text(f'SELECT MAX("{pk}") FROM "{table}"')).scalar()
    if mx is None:
        conn.execute(text(f"SELECT setval(:seq, 1, false)"), {"seq": seq})
    else:
        conn.execute(text(f"SELECT setval(:seq, :mx, true)"), {"seq": seq, "mx": int(mx)})


def needs_sequence(model_cls) -> bool:
    pk_cols = list(model_cls.__table__.primary_key.columns)
    if len(pk_cols) != 1:
        return False
    c = pk_cols[0]
    if not c.autoincrement:
        return False
    # PK = FK seul (ex. user_performance.user_id) : pas de séquence « id ».
    if c.foreign_keys:
        return False
    return True


def _truncate_postgres(conn) -> None:
    tables = ", ".join(f'"{t}"' for t in _TRUNCATE_ORDER)
    conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))


def _select_source_rows(model_cls, batch_size: int):
    """Sélection SQLite : flux (évite pertes sur grosses tables) ; lead_tags filtrés sur FK valides."""
    opts = {"stream_results": True, "yield_per": batch_size}
    if model_cls is LeadTag:
        return select(LeadTag).where(
            exists(select(1).select_from(Lead).where(Lead.id == LeadTag.lead_id)),
            exists(select(1).select_from(Tag).where(Tag.id == LeadTag.tag_id)),
        ).execution_options(**opts)
    return select(model_cls).execution_options(**opts)


def _copy_model(
    sqlite_sess: Session,
    pg_conn,
    model_cls,
    *,
    batch_size: int,
    dry_run: bool,
) -> int:
    if dry_run:
        if model_cls is LeadTag:
            n = sqlite_sess.scalar(
                select(func.count())
                .select_from(LeadTag)
                .where(
                    exists(select(1).select_from(Lead).where(Lead.id == LeadTag.lead_id)),
                    exists(select(1).select_from(Tag).where(Tag.id == LeadTag.tag_id)),
                )
            )
        else:
            n = sqlite_sess.scalar(select(func.count()).select_from(model_cls))
        return int(n or 0)

    table = model_cls.__table__
    stmt = _select_source_rows(model_cls, batch_size)
    total = 0
    buf: list[dict] = []
    for row in sqlite_sess.scalars(stmt):
        buf.append(row_dict(model_cls, row))
        if len(buf) >= batch_size:
            pg_conn.execute(insert(table), buf)
            total += len(buf)
            buf.clear()
    if buf:
        pg_conn.execute(insert(table), buf)
        total += len(buf)
    return total


def main() -> int:
    parser = argparse.ArgumentParser(description="Migrer les données SQLite → PostgreSQL.")
    parser.add_argument(
        "--sqlite",
        type=Path,
        default=None,
        help="Fichier .db source (défaut : résolution via sqlite_path)",
    )
    parser.add_argument("--dry-run", action="store_true", help="Compter les lignes sans écrire en PG.")
    parser.add_argument(
        "--truncate",
        action="store_true",
        help="TRUNCATE toutes les tables PostgreSQL (schéma Alembic) avant la copie.",
    )
    parser.add_argument("--batch-size", type=int, default=3000, help="Taille des lots d’insert.")
    args = parser.parse_args()

    from sqlite_path import resolve_sqlite_db_path

    sqlite_path = args.sqlite or resolve_sqlite_db_path()
    if not sqlite_path.is_file():
        print(f"Fichier SQLite introuvable : {sqlite_path}", file=sys.stderr)
        return 1

    pg_url = load_pg_sync_url()
    sqlite_engine = create_engine(_sqlite_url(sqlite_path), echo=False)
    pg_engine = create_engine(pg_url, echo=False)

    with Session(sqlite_engine) as sqlite_sess:
        if args.dry_run:
            print(f"Dry-run — source : {sqlite_path}")
            for model in COPY_ORDER:
                n = len(sqlite_sess.scalars(select(model)).all())
                print(f"  {model.__tablename__}: {n}")
            print("OK (aucune écriture PostgreSQL)")
            return 0

        with pg_engine.begin() as conn:
            if args.truncate:
                _truncate_postgres(conn)

            total = 0
            for model in COPY_ORDER:
                n = _copy_model(
                    sqlite_sess,
                    conn,
                    model,
                    batch_size=args.batch_size,
                    dry_run=False,
                )
                total += n
                print(f"  {model.__tablename__}: {n} lignes")
                if needs_sequence(model):
                    _reset_sequence(conn, model.__tablename__)

            print(f"Total lignes copiées : {total}")

    print("Migration terminée.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

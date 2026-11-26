"""
Module: db/session
Description: Moteur SQLAlchemy async, factory de sessions, initialisation des tables.
             SQLite : WAL + busy_timeout pour lecteurs concurrents (setters/closers) et écritures sérialisées.
"""
from pathlib import Path
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool
from app.config import get_settings
from db.base import Base

_settings = get_settings()

# Auto-create the data directory for SQLite if needed
_db_url = _settings.database_url
_is_sqlite = "sqlite" in _db_url
if _is_sqlite:
    _db_path_str = _db_url.split("///")[-1]
    if _db_path_str and _db_path_str not in (":memory:", ""):
        Path(_db_path_str).parent.mkdir(parents=True, exist_ok=True)

_connect_args: dict = {}
if _is_sqlite:
    _connect_args["check_same_thread"] = False
    # Attendre jusqu'à 30 s si la DB est verrouillée (background tasks vs endpoint sessions)
    _connect_args["timeout"] = 30

_engine_kw: dict = {
    "echo": _settings.environment == "development",
    "connect_args": _connect_args,
    "pool_pre_ping": True,
}
if _is_sqlite:
    # SQLite = un seul fichier : QueuePool multiplie les connexions concurrentes → verrous longs,
    # risque d'épuisement du pool et timeouts (504) après charge ou idle. NullPool = une connexion
    # par session, libérée immédiatement après la requête.
    _engine_kw["poolclass"] = NullPool
else:
    # 4 workers × (pool_size=5 + max_overflow=5) = 40 connexions max total
    # PostgreSQL max_connections=100 → large marge disponible
    _engine_kw.update(
        pool_size=5,
        max_overflow=5,
        pool_timeout=30,
        pool_recycle=3600,
    )

engine = create_async_engine(_settings.database_url, **_engine_kw)


@event.listens_for(engine.sync_engine, "connect")
def _sqlite_on_connect(dbapi_connection, connection_record) -> None:
    """Active le mode WAL : plusieurs lecteurs + un rédacteur (meilleur parallélisme qu’en mode rollback journal)."""
    if not _is_sqlite:
        return
    cursor = dbapi_connection.cursor()
    try:
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA synchronous=NORMAL")
        cursor.execute("PRAGMA foreign_keys=ON")
        # Aligné sur connect_args['timeout'] (secondes → ms)
        cursor.execute("PRAGMA busy_timeout=30000")
        # Cache page ~64 Mo : lectures concurrentes (dashboard, listes) sous charge.
        cursor.execute("PRAGMA cache_size=-64000")
        cursor.execute("PRAGMA temp_store=MEMORY")
        # I/O mappé en mémoire : lectures plus rapides sous charge (dashboard, listes).
        cursor.execute("PRAGMA mmap_size=268435456")

        def _sqlite_is_eu_phone_lead(primary: str | None, phones_json: str | None) -> int:
            from services.eu_phone import lead_has_eu_phone

            try:
                return 1 if lead_has_eu_phone(primary, phones_json) else 0
            except Exception:
                return 0

        dbapi_connection.create_function("is_eu_phone_lead", 2, _sqlite_is_eu_phone_lead)
    finally:
        cursor.close()


AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


async def init_db() -> None:
    """Crée toutes les tables si elles n'existent pas encore."""
    import db.models  # noqa: F401 — force import de tous les modèles
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        # Migrations SQLite : ajouter les colonnes manquantes si elles n'existent pas
        if "sqlite" in _db_url:
            from sqlalchemy import text
            migrations = [
                "ALTER TABLE users ADD COLUMN avatar_url VARCHAR(500)",
                "ALTER TABLE ai_analyses ADD COLUMN email_skipped INTEGER NOT NULL DEFAULT 0",
                "ALTER TABLE ai_analyses ADD COLUMN email_skip_reason VARCHAR(500)",
                "ALTER TABLE email_campaigns ADD COLUMN mode VARCHAR(20) NOT NULL DEFAULT 'template'",
                "ALTER TABLE email_sends ADD COLUMN sent_subject VARCHAR(1000)",
                "ALTER TABLE email_sends ADD COLUMN sent_body TEXT",
                "ALTER TABLE leads ADD COLUMN is_favorite INTEGER NOT NULL DEFAULT 0",
                "ALTER TABLE ai_analyses ADD COLUMN call_hooks TEXT",
                # Rôles : comptes existants au moment de la migration → admin (rétrocompat)
                "ALTER TABLE users ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'admin'",
                "ALTER TABLE users ADD COLUMN onboarding_completed INTEGER NOT NULL DEFAULT 0",
                "ALTER TABLE users ADD COLUMN integration_crm_company_id VARCHAR(128)",
                "ALTER TABLE tasks ADD COLUMN tag VARCHAR(120)",
                "ALTER TABLE tasks ADD COLUMN tags TEXT NOT NULL DEFAULT '[]'",
                "ALTER TABLE lead_status_events ADD COLUMN note TEXT",
                "ALTER TABLE member_lead_classifications ADD COLUMN assigned_closer_id INTEGER REFERENCES users(id) ON DELETE SET NULL",
                "ALTER TABLE member_lead_classifications ADD COLUMN resume_premier_appel TEXT NOT NULL DEFAULT ''",
                "ALTER TABLE member_lead_classifications ADD COLUMN info_second_appel TEXT NOT NULL DEFAULT ''",
                "ALTER TABLE member_lead_classifications ADD COLUMN resume_complement TEXT NOT NULL DEFAULT ''",
                "ALTER TABLE member_lead_classifications ADD COLUMN raison_perte TEXT NOT NULL DEFAULT ''",
                "ALTER TABLE member_lead_classifications ADD COLUMN resume_deuxieme_appel TEXT NOT NULL DEFAULT ''",
                "ALTER TABLE member_lead_classifications ADD COLUMN closing_probleme TEXT NOT NULL DEFAULT ''",
                "ALTER TABLE member_lead_classifications ADD COLUMN closing_urgence VARCHAR(16) NOT NULL DEFAULT ''",
                "ALTER TABLE member_lead_classifications ADD COLUMN closing_timing_rappel TEXT NOT NULL DEFAULT ''",
                "ALTER TABLE member_lead_classifications ADD COLUMN client_legal_json TEXT NOT NULL DEFAULT '{}'",
                "ALTER TABLE member_lead_classifications ADD COLUMN crm_export_status VARCHAR(32) NOT NULL DEFAULT 'none'",
                "ALTER TABLE member_lead_classifications ADD COLUMN crm_export_requested_at DATETIME",
                "ALTER TABLE member_lead_classifications ADD COLUMN crm_export_sent_at DATETIME",
                "ALTER TABLE member_lead_classifications ADD COLUMN crm_realignement_message TEXT",
                "ALTER TABLE member_lead_classifications ADD COLUMN crm_realignement_at DATETIME",
                "ALTER TABLE member_lead_classifications ADD COLUMN crm_external_contact_id VARCHAR(128)",
                "ALTER TABLE member_lead_classifications ADD COLUMN crm_external_company_id VARCHAR(128)",
                "ALTER TABLE member_lead_classifications ADD COLUMN delegation_notes TEXT NOT NULL DEFAULT ''",
                "ALTER TABLE member_lead_classifications ADD COLUMN script_used_id INTEGER REFERENCES sales_scripts(id) ON DELETE SET NULL",
                "ALTER TABLE member_lead_classifications ADD COLUMN delegated_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL",
                "ALTER TABLE member_lead_classifications ADD COLUMN delegated_at DATETIME",
            ]
            for migration in migrations:
                try:
                    await conn.execute(text(migration))
                except Exception:
                    pass  # colonne déjà présente
            # Migrer l’ancien champ `tag` (string) vers `tags` (JSON) si la ligne n’a pas encore de tags
            try:
                import json

                r = await conn.execute(text("PRAGMA table_info(tasks)"))
                cols = {row[1] for row in r.fetchall()}
                if "tags" in cols and "tag" in cols:
                    q = await conn.execute(
                        text(
                            "SELECT id, tag, tags FROM tasks "
                            "WHERE tag IS NOT NULL AND trim(tag) != ''"
                        )
                    )
                    for row in q.fetchall():
                        tid, tag_val, tags_col = row[0], row[1], row[2]
                        tags_empty = tags_col is None or str(tags_col).strip() in ("", "[]")
                        if not tags_empty:
                            continue
                        payload = json.dumps([tag_val.strip()], ensure_ascii=False)
                        await conn.execute(
                            text("UPDATE tasks SET tags = :p WHERE id = :id"),
                            {"p": payload, "id": tid},
                        )
            except Exception:
                pass
            # Ancien filtre classement « contactee » → non_contacte
            try:
                await conn.execute(
                    text(
                        "UPDATE member_lead_classifications SET filtre = 'non_contacte' WHERE filtre = 'contactee'"
                    )
                )
            except Exception:
                pass
            # Fiches « À closer » : remplir les nouveaux champs obligatoires (anciennes lignes)
            try:
                await conn.execute(
                    text(
                        """
                        UPDATE member_lead_classifications SET resume_premier_appel = notes
                        WHERE filtre = 'prometteur'
                          AND TRIM(COALESCE(resume_premier_appel, '')) = ''
                          AND TRIM(COALESCE(notes, '')) != ''
                        """
                    )
                )
                await conn.execute(
                    text(
                        """
                        UPDATE member_lead_classifications SET closing_probleme = notes
                        WHERE filtre = 'prometteur'
                          AND TRIM(COALESCE(closing_probleme, '')) = ''
                          AND TRIM(COALESCE(notes, '')) != ''
                        """
                    )
                )
                await conn.execute(
                    text(
                        """
                        UPDATE member_lead_classifications SET resume_premier_appel = 'À compléter'
                        WHERE filtre = 'prometteur' AND TRIM(COALESCE(resume_premier_appel, '')) = ''
                        """
                    )
                )
                await conn.execute(
                    text(
                        """
                        UPDATE member_lead_classifications SET closing_probleme = 'À compléter'
                        WHERE filtre = 'prometteur' AND TRIM(COALESCE(closing_probleme, '')) = ''
                        """
                    )
                )
                await conn.execute(
                    text(
                        """
                        UPDATE member_lead_classifications SET closing_timing_rappel = 'À préciser'
                        WHERE filtre = 'prometteur' AND TRIM(COALESCE(closing_timing_rappel, '')) = ''
                        """
                    )
                )
                await conn.execute(
                    text(
                        """
                        UPDATE member_lead_classifications SET closing_urgence = 'faible'
                        WHERE filtre = 'prometteur' AND TRIM(COALESCE(closing_urgence, '')) = ''
                        """
                    )
                )
            except Exception:
                pass
            # Statuts pipeline membre : migration des anciennes valeurs → nc / ct / pm / rdv / kol
            try:
                await conn.execute(
                    text("UPDATE leads SET status = 'nc' WHERE status = 'new'")
                )
                await conn.execute(
                    text(
                        "UPDATE leads SET status = 'ct' WHERE status IN ('contacted', 'contacted_manual')"
                    )
                )
                await conn.execute(
                    text("UPDATE leads SET status = 'pm' WHERE status = 'qualified'")
                )
                await conn.execute(
                    text("UPDATE leads SET status = 'kol' WHERE status = 'rejected'")
                )
                await conn.execute(
                    text(
                        "UPDATE leads SET status = 'nc' WHERE status NOT IN ('nc','ct','pm','rdv','kol')"
                    )
                )
            except Exception:
                pass

    from services.sales_script_seed import seed_sales_scripts

    await seed_sales_scripts()

"""
Module: app/api/auth
Description: Connexion et gestion du profil utilisateur.
             L'inscription est désactivée (application privée).
             Brute-force : 5 échecs → blocage 5h, par IP et par email.
"""
from __future__ import annotations
import asyncio
import logging
import re
from datetime import datetime, timezone, timedelta
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, Request, UploadFile, File
from pydantic import BaseModel, Field
from sqlalchemy import select, text
from app.dependencies import DBSession
from app.config import get_settings
from app.auth import hash_password, verify_password, create_access_token
from app.auth_deps import get_current_user, normalize_role
from db.models.user import User

logger = logging.getLogger("leadsqg.auth")

_BACKEND_ROOT = Path(__file__).resolve().parent.parent.parent
_STATIC_AVATARS = _BACKEND_ROOT / "static" / "avatars"
_ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "gif", "webp"}
_MAX_SIZE_MB = 5

# ─── Brute-force protection ──────────────────────────────────────────────────
_MAX_ATTEMPTS   = 5
_LOCKOUT_HOURS  = 5
_LOCKOUT_SECS   = _LOCKOUT_HOURS * 3600

_lock = asyncio.Lock()
# key → (attempts: int, locked_until: datetime | None)
_attempts: dict[str, tuple[int, datetime | None]] = {}


def _bf_key_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    ip = forwarded.split(",")[0].strip() if forwarded else (request.client.host if request.client else "unknown")
    return f"ip:{ip}"


def _bf_key_email(email: str) -> str:
    return f"email:{email.lower()}"


async def _check_lockout(key: str) -> None:
    """Lève 429 si le compte/IP est encore bloqué."""
    async with _lock:
        entry = _attempts.get(key)
        if not entry:
            return
        attempts, locked_until = entry
        if locked_until and datetime.now(timezone.utc) < locked_until:
            remaining = int((locked_until - datetime.now(timezone.utc)).total_seconds() / 60)
            raise HTTPException(
                status_code=429,
                detail=f"Trop de tentatives. Accès bloqué pour encore {remaining} minute(s).",
                headers={"Retry-After": str(int((locked_until - datetime.now(timezone.utc)).total_seconds()))},
            )
        if locked_until and datetime.now(timezone.utc) >= locked_until:
            _attempts.pop(key, None)


async def _record_failure(key: str) -> None:
    async with _lock:
        entry = _attempts.get(key, (0, None))
        attempts = entry[0] + 1
        locked_until = None
        if attempts >= _MAX_ATTEMPTS:
            locked_until = datetime.now(timezone.utc) + timedelta(seconds=_LOCKOUT_SECS)
            logger.warning("Brute-force lockout déclenché pour %s (%d tentatives)", key, attempts)
        _attempts[key] = (attempts, locked_until)


async def _reset_attempts(*keys: str) -> None:
    async with _lock:
        for key in keys:
            _attempts.pop(key, None)


# ─── Helpers ─────────────────────────────────────────────────────────────────

def _user_to_dict(user: User) -> dict:
    out = {"id": user.id, "email": user.email, "name": user.name}
    out["avatar_url"] = f"/api/static/{user.avatar_url}" if user.avatar_url else None
    out["role"] = normalize_role(getattr(user, "role", None))
    out["onboarding_completed"] = bool(getattr(user, "onboarding_completed", False))
    cid = getattr(user, "integration_crm_company_id", None)
    out["integration_crm_company_id"] = (cid.strip() if isinstance(cid, str) else None) or None
    return out


router = APIRouter(prefix="/auth", tags=["auth"])


class LoginBody(BaseModel):
    email: str
    password: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict


class UpdateProfileBody(BaseModel):
    name: str | None = None
    email: str | None = None
    current_password: str | None = None
    new_password: str | None = None
    onboarding_completed: bool | None = None


class TableRowCount(BaseModel):
    name: str
    rows: int


class DatabaseStatsResponse(BaseModel):
    """Aperçu léger de la base (SQLite fichier ou PostgreSQL serveur)."""

    updated_at: str
    engine: str = Field(default="sqlite", description="sqlite | postgresql")
    db_size_bytes: int | None = None
    db_path: str | None = Field(
        default=None,
        description="SQLite : chemin fichier. PostgreSQL : host:port/dbname (sans mot de passe).",
    )
    integrity: str | None = None
    sqlite_version: str | None = Field(
        default=None,
        description="Version SQLite ou bannière version() PostgreSQL.",
    )
    tables: list[TableRowCount]
    total_rows: int


def _resolve_sqlite_path(database_url: str) -> Path | None:
    m = re.match(r"sqlite(?:\+aiosqlite)?:///(.+)", database_url.strip())
    if not m:
        return None
    raw = m.group(1).strip()
    p = Path(raw)
    if p.is_absolute():
        return p.resolve()
    if raw.startswith("./"):
        raw = raw[2:]
    return (_BACKEND_ROOT / raw).resolve()


def _pg_display_target(database_url: str) -> str | None:
    """Host:port/db sans credentials pour l’UI admin."""
    u = database_url.strip()
    for prefix in ("postgresql+asyncpg://", "postgresql+psycopg2://", "postgresql://"):
        if u.startswith(prefix):
            u = "postgresql://" + u[len(prefix) :]
            break
    else:
        return None
    try:
        from urllib.parse import urlparse

        p = urlparse(u)
        host = p.hostname or "127.0.0.1"
        port = p.port or 5432
        db = (p.path or "/").lstrip("/") or "postgres"
        return f"{host}:{port}/{db}"
    except Exception:
        return "postgresql"


PASSWORD_MIN_LEN = 8
PASSWORD_MAX_LEN = 128


# ─── Routes ──────────────────────────────────────────────────────────────────

@router.post("/register", include_in_schema=False)
async def register_disabled() -> None:
    """Inscription désactivée — application privée."""
    raise HTTPException(status_code=403, detail="L'inscription est désactivée.")


@router.post("/login", response_model=AuthResponse)
async def login(body: LoginBody, request: Request, db: DBSession):
    key_ip    = _bf_key_ip(request)
    key_email = _bf_key_email(body.email)

    # Vérification blocage avant toute opération
    await _check_lockout(key_ip)
    await _check_lockout(key_email)

    result = await db.execute(select(User).where(User.email == body.email.lower()))
    user = result.scalar_one_or_none()

    if not user or not verify_password(body.password, user.password_hash):
        await _record_failure(key_ip)
        await _record_failure(key_email)
        logger.warning("Échec de connexion pour %s depuis %s", body.email, key_ip)
        # Réponse volontairement générique (pas d'info-divulgation)
        raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect.")

    await _reset_attempts(key_ip, key_email)
    token = create_access_token(subject=str(user.id))
    logger.info("Connexion réussie pour user %s", user.id)
    return AuthResponse(access_token=token, user=_user_to_dict(user))


@router.get("/me")
async def get_me(user: User = Depends(get_current_user)):
    return _user_to_dict(user)


@router.post("/refresh", response_model=AuthResponse)
async def refresh_token(user: User = Depends(get_current_user)):
    """Renouvelle le JWT tant que le token courant est encore valide (session glissante côté client)."""
    token = create_access_token(subject=str(user.id))
    return AuthResponse(access_token=token, user=_user_to_dict(user))


@router.get("/database-stats", response_model=DatabaseStatsResponse)
async def get_database_stats(
    db: DBSession,
    user: User = Depends(get_current_user),
):
    """
    Volumétrie tables + métadonnées (SQLite fichier ou PostgreSQL).
    Le chemin / cible complète n'est renvoyé que pour les administrateurs.
    """
    settings = get_settings()
    url = settings.database_url.strip().lower()
    is_admin = normalize_role(getattr(user, "role", None)) == "admin"

    if "postgresql" in url:
        db_path_str: str | None = _pg_display_target(settings.database_url) if is_admin else None
        db_size: int | None = None
        integrity: str | None = None
        pg_ver: str | None = None
        try:
            sz = (await db.execute(text("SELECT pg_database_size(current_database())"))).scalar_one()
            db_size = int(sz) if sz is not None else None
            chk = (await db.execute(text("SELECT 1"))).scalar_one()
            integrity = "ok" if chk == 1 else None
            pg_ver = (await db.execute(text("SELECT version()"))).scalar_one()
            if isinstance(pg_ver, str):
                pg_ver = pg_ver.split("\n")[0][:200]
        except Exception as e:
            logger.warning("database-stats postgres: %s", e)

        names_result = await db.execute(
            text(
                "SELECT tablename FROM pg_tables WHERE schemaname = 'public' "
                "ORDER BY tablename"
            )
        )
        table_names = [r[0] for r in names_result.fetchall()]
        tables: list[TableRowCount] = []
        total_rows = 0
        for tname in table_names:
            safe = tname.replace('"', '""')
            cnt = (await db.execute(text(f'SELECT COUNT(*) FROM "{safe}"'))).scalar_one()
            n = int(cnt)
            tables.append(TableRowCount(name=tname, rows=n))
            total_rows += n

        return DatabaseStatsResponse(
            updated_at=datetime.now(timezone.utc).isoformat(),
            engine="postgresql",
            db_size_bytes=db_size,
            db_path=db_path_str,
            integrity=integrity,
            sqlite_version=pg_ver,
            tables=tables,
            total_rows=total_rows,
        )

    db_path = _resolve_sqlite_path(settings.database_url)
    db_size = None
    db_path_str = str(db_path.resolve()) if db_path and is_admin else None
    if db_path and db_path.is_file():
        db_size = db_path.stat().st_size

    integrity = None
    sqlite_ver = None
    try:
        row = (await db.execute(text("PRAGMA integrity_check"))).fetchone()
        integrity = row[0] if row else None
        rowv = (await db.execute(text("SELECT sqlite_version()"))).fetchone()
        sqlite_ver = rowv[0] if rowv else None
    except Exception as e:
        logger.warning("database-stats pragma: %s", e)

    names_result = await db.execute(
        text(
            "SELECT name FROM sqlite_master WHERE type = 'table' "
            "AND name NOT LIKE 'sqlite_%' ORDER BY name"
        )
    )
    table_names = [r[0] for r in names_result.fetchall()]
    tables = []
    total_rows = 0
    for tname in table_names:
        safe = tname.replace('"', '""')
        cnt = (await db.execute(text(f'SELECT COUNT(*) FROM "{safe}"'))).scalar_one()
        n = int(cnt)
        tables.append(TableRowCount(name=tname, rows=n))
        total_rows += n

    return DatabaseStatsResponse(
        updated_at=datetime.now(timezone.utc).isoformat(),
        engine="sqlite",
        db_size_bytes=db_size,
        db_path=db_path_str,
        integrity=integrity,
        sqlite_version=sqlite_ver,
        tables=tables,
        total_rows=total_rows,
    )


@router.patch("/me")
async def update_me(
    body: UpdateProfileBody,
    db: DBSession,
    user: User = Depends(get_current_user),
):

    if body.name is not None:
        name = body.name.strip()
        if not name:
            raise HTTPException(status_code=400, detail="Le nom ne peut pas être vide.")
        user.name = name

    if body.email is not None:
        new_email = body.email.lower().strip()
        if new_email != user.email:
            existing = await db.execute(select(User).where(User.email == new_email))
            if existing.scalar_one_or_none():
                raise HTTPException(status_code=400, detail="Cette adresse email est déjà utilisée.")
            user.email = new_email

    if body.onboarding_completed is not None:
        user.onboarding_completed = body.onboarding_completed

    if body.new_password is not None:
        if not body.current_password:
            raise HTTPException(status_code=400, detail="Le mot de passe actuel est requis.")
        if not verify_password(body.current_password, user.password_hash):
            raise HTTPException(status_code=400, detail="Mot de passe actuel incorrect.")
        if len(body.new_password) < PASSWORD_MIN_LEN:
            raise HTTPException(status_code=400, detail="Le nouveau mot de passe doit faire au moins 6 caractères.")
        if len(body.new_password) > PASSWORD_MAX_LEN:
            raise HTTPException(status_code=400, detail="Le nouveau mot de passe ne peut pas dépasser 64 caractères.")
        user.password_hash = hash_password(body.new_password)

    await db.flush()
    return _user_to_dict(user)


@router.post("/me/avatar")
async def upload_avatar(
    db: DBSession,
    user: User = Depends(get_current_user),
    file: UploadFile = File(...),
):
    """Upload une image de profil. Accepte jpg, png, gif, webp. Max 5 Mo."""
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Le fichier doit être une image (jpg, png, gif, webp).")
    ext = (file.filename or "").split(".")[-1].lower() if file.filename else ""
    if ext not in _ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Extension non autorisée. Utilisez jpg, png, gif ou webp.")
    content = await file.read()
    if len(content) > _MAX_SIZE_MB * 1024 * 1024:
        raise HTTPException(status_code=400, detail=f"Fichier trop volumineux (max {_MAX_SIZE_MB} Mo).")
    _STATIC_AVATARS.mkdir(parents=True, exist_ok=True)
    # Un seul fichier par user : avatars/{user_id}.{ext}
    safe_ext = ext if ext != "jpeg" else "jpg"
    filename = f"{user.id}.{safe_ext}"
    path = _STATIC_AVATARS / filename
    path.write_bytes(content)
    user.avatar_url = f"avatars/{filename}"
    await db.flush()
    return _user_to_dict(user)

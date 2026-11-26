"""
Dépendances FastAPI : utilisateur courant (JWT) et contrôle rôle administrateur.
"""
from __future__ import annotations

from fastapi import Depends, Header, HTTPException

from app.auth import decode_access_token
from app.dependencies import DBSession
from db.models.user import User

ROLE_MEMBER = "member"
ROLE_ADMIN = "admin"
ROLE_SETTER = "setter"
ROLE_CLOSER = "closer"
# Setter et closer combinés (même accès que les deux rôles).
ROLE_SETTER_CLOSER = "setter_closer"

# Rôles collaborateur (hors admin) : setter, closer, setter+closer, ou legacy « member » (traité comme setter).
WORKSPACE_ROLES = frozenset({ROLE_MEMBER, ROLE_SETTER, ROLE_CLOSER, ROLE_SETTER_CLOSER})

_ADMIN_ALIASES = frozenset({"admin", "administrator", "administrateur"})


def normalize_role(role: str | None) -> str:
    """Rôle canonique (minuscules) pour comparaisons — évite Admin / espaces / libellés FR."""
    if role is None:
        return ROLE_MEMBER
    r = str(role).strip().lower()
    if not r:
        return ROLE_MEMBER
    if r in _ADMIN_ALIASES:
        return ROLE_ADMIN
    if r in ("membre",):
        return ROLE_MEMBER
    if r in (ROLE_SETTER, ROLE_CLOSER, ROLE_MEMBER, ROLE_SETTER_CLOSER):
        return r
    return ROLE_MEMBER


def is_closer_role(role: str | None) -> bool:
    r = role or ROLE_MEMBER
    return r in (ROLE_CLOSER, ROLE_SETTER_CLOSER)


def is_setter_role(role: str | None) -> bool:
    """Setter explicite, setter+closer, ou « member » historique : même accès base + classement perso."""
    r = role or ROLE_MEMBER
    return r in (ROLE_MEMBER, ROLE_SETTER, ROLE_SETTER_CLOSER)


def is_workspace_non_admin(role: str | None) -> bool:
    return (role or ROLE_MEMBER) in WORKSPACE_ROLES


def is_pure_closer_role(role: str | None) -> bool:
    """Closer sans colonnes setter — exclut setter_closer."""
    return (role or ROLE_MEMBER) == ROLE_CLOSER


def is_setter_closer_role(role: str | None) -> bool:
    """Setter et closer combinés : accès base + classement perso + pool closer global."""
    return normalize_role(role) == ROLE_SETTER_CLOSER


async def get_current_user(
    db: DBSession,
    authorization: str | None = Header(default=None),
) -> User:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Non authentifié.")
    token = authorization.removeprefix("Bearer ").strip()
    user_id = decode_access_token(token)
    if not user_id:
        raise HTTPException(status_code=401, detail="Token invalide ou expiré.")
    user = await db.get(User, int(user_id))
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable.")
    return user


async def require_admin(
    user: User = Depends(get_current_user),
) -> User:
    if normalize_role(getattr(user, "role", None)) != ROLE_ADMIN:
        raise HTTPException(status_code=403, detail="Réservé aux administrateurs.")
    return user


async def get_current_user_optional(
    db: DBSession,
    authorization: str | None = Header(default=None),
) -> User | None:
    """Utilisateur JWT si le token est valide, sinon None (sans erreur)."""
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization.removeprefix("Bearer ").strip()
    user_id = decode_access_token(token)
    if not user_id:
        return None
    user = await db.get(User, int(user_id))
    return user

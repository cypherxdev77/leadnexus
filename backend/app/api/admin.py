"""
Module: app/api/admin
Description: Endpoints d'administration (reset base, init catégories, auto-catégorisation).
"""
from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select, text

from app.dependencies import DBSession
from app.config import get_settings
from app.auth import hash_password
from app.auth_deps import (
    ROLE_ADMIN,
    ROLE_CLOSER,
    ROLE_MEMBER,
    ROLE_SETTER,
    ROLE_SETTER_CLOSER,
    get_current_user,
    normalize_role,
    require_admin,
)
from app.api.auth import PASSWORD_MAX_LEN, PASSWORD_MIN_LEN
from db.base import utcnow
from db.models.user import User

router = APIRouter(
    prefix="/admin",
    tags=["admin"],
    dependencies=[Depends(require_admin)],
)

# ── Arborescence par défaut ────────────────────────────────────────────────────
DEFAULT_CATEGORIES: list[dict] = [
    {"name": "Commerce & Services",   "color": "#c9a96e", "order_index": 0, "children": [
        {"name": "Restauration & Alimentation", "color": "#c4986d"},
        {"name": "Hôtellerie & Accueil",        "color": "#c4986d"},
        {"name": "E-commerce & Boutiques",      "color": "#c4986d"},
        {"name": "Services aux Entreprises",    "color": "#c4986d"},
        {"name": "Tourisme & Loisirs",          "color": "#c4986d"},
    ]},
    {"name": "Artisanat & Bâtiment",  "color": "#6da8c4", "order_index": 1, "children": [
        {"name": "BTP & Construction",          "color": "#5a90ac"},
        {"name": "Plomberie & Électricité",     "color": "#5a90ac"},
        {"name": "Décoration & Aménagement",    "color": "#5a90ac"},
    ]},
    {"name": "Santé & Bien-être",     "color": "#6dc48a", "order_index": 2, "children": [
        {"name": "Médecine & Cliniques",        "color": "#5aab76"},
        {"name": "Beauté & Esthétique",         "color": "#5aab76"},
        {"name": "Sport & Fitness",             "color": "#5aab76"},
    ]},
    {"name": "Immobilier",            "color": "#a86dc4", "order_index": 3, "children": [
        {"name": "Agences Immobilières",        "color": "#9058b0"},
        {"name": "Location",                    "color": "#9058b0"},
        {"name": "Vente",                       "color": "#9058b0"},
    ]},
    {"name": "Automobile",            "color": "#c46d6d", "order_index": 4, "children": [
        {"name": "Garages & Réparation",        "color": "#ab5a5a"},
        {"name": "Vente de Véhicules",          "color": "#ab5a5a"},
    ]},
    {"name": "Numérique & Tech",      "color": "#6da8c4", "order_index": 5, "children": [
        {"name": "Développement Web",           "color": "#5a90ac"},
        {"name": "Marketing Digital",           "color": "#5a90ac"},
        {"name": "SaaS & Logiciels",            "color": "#5a90ac"},
    ]},
    {"name": "Autres",                "color": "#4a4845", "order_index": 99, "children": []},
]

# Mapping secteur enricher → slug catégorie enfant
SECTOR_TO_CATEGORY_SLUG: dict[str, str] = {
    "restauration": "restauration-alimentation",
    "hôtellerie": "hotellerie-accueil",
    "e-commerce": "e-commerce-boutiques",
    "service": "services-aux-entreprises",
    "tourisme": "tourisme-loisirs",
    "bâtiment": "btp-construction",
    "beauté": "beaute-esthetique",
    "santé": "medecine-cliniques",
    "immobilier": "agences-immobilieres",
    "automobile": "garages-reparation",
}


@router.post("/init-categories")
async def init_categories(db: DBSession):
    """Crée l'arborescence de catégories par défaut si elle n'existe pas encore."""
    from db.models.category import Category

    async def _create_if_missing(name: str, color: str, order_index: int, parent_id: int | None) -> int:
        slug = Category.to_slug(name)
        result = await db.execute(select(Category).where(Category.slug == slug))
        existing = result.scalar_one_or_none()
        if existing:
            return existing.id
        cat = Category(name=name, slug=slug, color=color, order_index=order_index, parent_id=parent_id)
        db.add(cat)
        await db.flush()
        return cat.id

    created = 0
    for root in DEFAULT_CATEGORIES:
        root_id = await _create_if_missing(root["name"], root["color"], root["order_index"], None)
        for child in root.get("children", []):
            child_id = await _create_if_missing(child["name"], child["color"], 0, root_id)
            if child_id:
                created += 1
        created += 1

    return {"ok": True, "message": f"{created} catégories créées ou déjà existantes."}


@router.post("/auto-categorize")
async def auto_categorize(db: DBSession):
    """Assigne automatiquement une catégorie aux leads sans catégorie selon leur secteur."""
    from db.models.lead import Lead
    from db.models.category import Category

    # Charger le mapping slug → id
    result = await db.execute(select(Category.slug, Category.id))
    slug_to_id = {row[0]: row[1] for row in result.all()}

    # Leads sans catégorie
    leads_result = await db.execute(
        select(Lead).where(Lead.category_id.is_(None), Lead.sector.isnot(None))
    )
    leads = leads_result.scalars().all()

    assigned = 0
    for lead in leads:
        sector = (lead.sector or "").lower()
        target_slug = SECTOR_TO_CATEGORY_SLUG.get(sector)
        if target_slug and target_slug in slug_to_id:
            lead.category_id = slug_to_id[target_slug]
            assigned += 1
        elif "autres" in slug_to_id:
            lead.category_id = slug_to_id["autres"]

    await db.flush()
    return {"ok": True, "assigned": assigned, "total_checked": len(leads)}


# ── Tags par défaut ───────────────────────────────────────────────────────────
DEFAULT_TAGS: list[dict] = [
    # Qualité du lead
    {"name": "Haute qualité",    "color": "#6dc48a", "desc": "Score de qualité ≥ 7/10",              "group": "qualite"},
    {"name": "Qualité moyenne",  "color": "#c4986d", "desc": "Score de qualité entre 4 et 7",         "group": "qualite"},
    {"name": "Faible qualité",   "color": "#c46d6d", "desc": "Score de qualité < 4/10",               "group": "qualite"},
    # Contact disponible
    {"name": "Avec email",       "color": "#6da8c4", "desc": "Adresse email disponible",              "group": "contact"},
    {"name": "Avec téléphone",   "color": "#a86dc4", "desc": "Numéro de téléphone disponible",        "group": "contact"},
    # Manuel uniquement — jamais assigné par auto-tag
    {"name": "calling",          "color": "#22c55e", "desc": "Contacté par téléphone (ajout manuel)", "group": "contact", "is_auto": False},
    {
        "name": "Sans réponse (manuel)",
        "slug": "manual_no_reply",
        "color": "#94a3b8",
        "desc": "Contact manuel — le prospect n’a pas encore répondu",
        "group": "contact",
        "is_auto": False,
    },
    {
        "name": "A répondu (manuel)",
        "slug": "manual_replied",
        "color": "#34d399",
        "desc": "Contact manuel — le prospect a répondu",
        "group": "contact",
        "is_auto": False,
    },
    {"name": "Contact complet",  "color": "#6dc48a", "desc": "Email + téléphone + adresse",           "group": "contact"},
    {"name": "Sans contact",     "color": "#c46d6d", "desc": "Ni email ni téléphone",                 "group": "contact"},
    # Pays
    {"name": "France",           "color": "#3d6a8f", "desc": "Site basé en France",                   "group": "pays"},
    {"name": "Belgique",         "color": "#c9a96e", "desc": "Site basé en Belgique",                 "group": "pays"},
    {"name": "Suisse",           "color": "#6dc48a", "desc": "Site basé en Suisse",                   "group": "pays"},
    {"name": "Allemagne",        "color": "#c46d6d", "desc": "Site basé en Allemagne",                "group": "pays"},
    {"name": "International",    "color": "#4a4845", "desc": ".com / .io / sans TLD local",           "group": "pays"},
    # Secteur
    {"name": "Restauration",     "color": "#c4986d", "desc": "Secteur restauration / alimentation",   "group": "secteur"},
    {"name": "Hôtellerie",       "color": "#c9a96e", "desc": "Hôtels, gîtes, auberges",              "group": "secteur"},
    {"name": "Immobilier",       "color": "#a86dc4", "desc": "Agences, location, vente",              "group": "secteur"},
    {"name": "Automobile",       "color": "#c46d6d", "desc": "Garages, concessionnaires",             "group": "secteur"},
    {"name": "Bâtiment",         "color": "#6da8c4", "desc": "BTP, artisanat, rénovation",            "group": "secteur"},
    {"name": "Beauté",           "color": "#a86dc4", "desc": "Coiffeurs, esthétique, spa",            "group": "secteur"},
    {"name": "Santé",            "color": "#6dc48a", "desc": "Médecins, cliniques, pharmacies",       "group": "secteur"},
    {"name": "E-commerce",       "color": "#96bf48", "desc": "Boutiques en ligne",                    "group": "secteur"},
    {"name": "Tourisme",         "color": "#6da8c4", "desc": "Agences de voyage, excursions",         "group": "secteur"},
    {"name": "Services",         "color": "#4a4845", "desc": "Consulting, formation, services B2B",   "group": "secteur"},
    # Technologies
    {"name": "WordPress",        "color": "#21759b", "desc": "CMS WordPress détecté",                 "group": "tech"},
    {"name": "Shopify",          "color": "#96bf48", "desc": "Plateforme e-commerce Shopify",         "group": "tech"},
    {"name": "Wix",              "color": "#0C6EBD", "desc": "Constructeur de site Wix",              "group": "tech"},
    {"name": "Squarespace",      "color": "#222222", "desc": "Constructeur Squarespace",              "group": "tech"},
    {"name": "React/Next.js",    "color": "#61dafb", "desc": "Stack front-end moderne",               "group": "tech"},
    {"name": "WooCommerce",      "color": "#96588a", "desc": "Plugin e-commerce WordPress",           "group": "tech"},
]

# Règles d'auto-tagging : (slug_du_tag, lambda lead → bool)
_TECH_RULES: list[tuple[str, str]] = [
    ("wordpress",   "wordpress"),
    ("shopify",     "shopify"),
    ("wix",         "wix"),
    ("squarespace", "squarespace"),
    ("react-next-js", "react"),
    ("react-next-js", "next"),
    ("woocommerce", "woocommerce"),
]

_SECTOR_TO_TAG: dict[str, str] = {
    "restauration": "restauration",
    "hôtellerie": "hotellerie",
    "immobilier": "immobilier",
    "automobile": "automobile",
    "bâtiment": "batiment",
    "beauté": "beaute",
    "santé": "sante",
    "e-commerce": "e-commerce",
    "tourisme": "tourisme",
    "service": "services",
}

_COUNTRY_TO_TAG: dict[str, str] = {
    "france": "france",
    "belgique": "belgique",
    "suisse": "suisse",
    "allemagne": "allemagne",
    "international": "international",
}


@router.post("/init-tags")
async def init_tags(db: DBSession):
    """Crée l'ensemble des tags par défaut (qualité, contact, pays, secteur, tech)."""
    from db.models.tag import Tag

    created = 0
    for t in DEFAULT_TAGS:
        slug = t.get("slug") or Tag.to_slug(t["name"])
        result = await db.execute(select(Tag).where(Tag.slug == slug))
        if result.scalar_one_or_none():
            continue
        tag = Tag(
            name=t["name"], slug=slug, color=t["color"],
            description=t["desc"], is_auto=t.get("is_auto", True),
        )
        db.add(tag)
        created += 1
    await db.flush()
    return {"ok": True, "created": created, "message": f"{created} tag(s) créé(s)."}


@router.post("/auto-tag")
async def auto_tag(db: DBSession):
    """Analyse chaque lead et lui assigne les tags correspondant à ses données."""
    from db.models.lead import Lead, LeadTag
    from db.models.tag import Tag

    # Charger tous les tags slug → id
    result = await db.execute(select(Tag.slug, Tag.id))
    slug_to_id: dict[str, int] = {row[0]: row[1] for row in result.all()}

    # Charger les associations existantes pour éviter les doublons
    lt_result = await db.execute(select(LeadTag.lead_id, LeadTag.tag_id))
    existing_pairs: set[tuple[int, int]] = {(r[0], r[1]) for r in lt_result.all()}

    # Charger tous les leads
    leads_result = await db.execute(select(Lead))
    leads = leads_result.scalars().all()

    def _slug(name: str) -> str:
        import re
        return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")

    def _add(lead_id: int, tag_slug: str) -> None:
        tid = slug_to_id.get(tag_slug)
        if tid and (lead_id, tid) not in existing_pairs:
            db.add(LeadTag(lead_id=lead_id, tag_id=tid, created_at=utcnow()))
            existing_pairs.add((lead_id, tid))

    for lead in leads:
        lid = lead.id
        score = lead.quality_score or 0.0
        has_email = bool(lead.primary_email)
        has_phone = bool(lead.primary_phone)
        has_addr = bool(lead.address)
        tech = [t.lower() for t in (lead.detected_tech or [])]
        sector = (lead.sector or "").lower()
        country = (lead.country or "").lower()

        # ── Qualité
        if score >= 7.0:
            _add(lid, "haute-qualite")
        elif score >= 4.0:
            _add(lid, "qualite-moyenne")
        else:
            _add(lid, "faible-qualite")

        # ── Contact
        if has_email:
            _add(lid, "avec-email")
        if has_phone:
            _add(lid, "avec-telephone")
        if has_email and has_phone and has_addr:
            _add(lid, "contact-complet")
        if not has_email and not has_phone:
            _add(lid, "sans-contact")

        # ── Pays
        tag_country = _COUNTRY_TO_TAG.get(country)
        if tag_country:
            _add(lid, _slug(tag_country))

        # ── Secteur
        tag_sector = _SECTOR_TO_TAG.get(sector)
        if tag_sector:
            _add(lid, _slug(tag_sector))

        # ── Technologies
        for tag_slug, kw in _TECH_RULES:
            if any(kw in t for t in tech):
                _add(lid, tag_slug)

    await db.flush()
    return {"ok": True, "leads_processed": len(leads)}


@router.post("/reset")
async def reset_database(db: DBSession):
    """
    Reset complet : supprime toutes les données de l'app SAUF les users.
    Ordre respecté pour les clés étrangères.
    Autorisé en development/test.
    """
    settings = get_settings()
    if settings.environment not in ("development", "test"):
        raise HTTPException(status_code=403, detail="Reset disabled in production")
    # Ordre : tables dépendantes d'abord, puis tables principales (users non touché)
    tables = [
        "email_sends",      # FK → campaigns, leads
        "lead_tags",        # FK → leads, tags
        "ai_analyses",      # FK → leads
        "email_campaigns",
        "scrape_jobs",
        "leads",
        "tags",
        "categories",
    ]
    for table in tables:
        await db.execute(text(f"DELETE FROM {table}"))
    await db.commit()
    return {"ok": True, "message": "Base réinitialisée (toutes les données sauf les utilisateurs)."}


# ── Utilisateurs (rôles) ──────────────────────────────────────────────────────


_WORKSPACE_ROLES = frozenset({ROLE_MEMBER, ROLE_SETTER, ROLE_CLOSER, ROLE_SETTER_CLOSER})
# Collaborateurs (hors admin) : peuvent se voir affecter une entreprise CrmNexus (liste intégration).
_CRM_COMPANY_ASSIGNABLE_ROLES = _WORKSPACE_ROLES


class SetUserRoleBody(BaseModel):
    role: Literal["member", "admin", "setter", "closer", "setter_closer"]


class SetUserIntegrationCrmCompanyBody(BaseModel):
    """ID entreprise CrmNexus (`GET /api/integration/companies`) — null pour effacer."""

    integration_crm_company_id: str | None = None


class CreateUserBody(BaseModel):
    email: str
    name: str
    password: str
    role: Literal["member", "admin", "setter", "closer", "setter_closer"] = "member"
    integration_crm_company_id: str | None = None


@router.post("/users")
async def create_app_user(body: CreateUserBody, db: DBSession):
    """Crée un compte (membre par défaut). Réservé aux administrateurs."""
    email = body.email.lower().strip()
    if not email or "@" not in email:
        raise HTTPException(status_code=400, detail="Email invalide.")
    name = body.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Le nom est requis.")
    pw = body.password
    if len(pw) < PASSWORD_MIN_LEN:
        raise HTTPException(
            status_code=400,
            detail=f"Le mot de passe doit faire au moins {PASSWORD_MIN_LEN} caractères.",
        )
    if len(pw) > PASSWORD_MAX_LEN:
        raise HTTPException(status_code=400, detail="Mot de passe trop long.")
    existing = await db.execute(select(User).where(User.email == email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Cette adresse email est déjà utilisée.")
    if body.role == ROLE_ADMIN:
        role = ROLE_ADMIN
    elif body.role in _WORKSPACE_ROLES:
        role = body.role
    else:
        role = ROLE_MEMBER
    iccid: str | None = None
    if role in _WORKSPACE_ROLES and body.integration_crm_company_id:
        s = body.integration_crm_company_id.strip()
        if len(s) > 128:
            raise HTTPException(status_code=400, detail="integration_crm_company_id trop long.")
        iccid = s
    user = User(
        email=email,
        name=name,
        password_hash=hash_password(pw),
        role=role,
        integration_crm_company_id=iccid,
    )
    db.add(user)
    await db.flush()
    return {
        "id": user.id,
        "email": user.email,
        "name": user.name,
        "role": user.role,
        "integration_crm_company_id": user.integration_crm_company_id,
        "created_at": user.created_at.isoformat() if user.created_at else "",
    }


@router.get("/users")
async def list_app_users(db: DBSession):
    """Liste les comptes applicatifs (sans hash mot de passe)."""
    result = await db.execute(select(User).order_by(User.id.asc()))
    rows = result.scalars().all()
    return [
        {
            "id": u.id,
            "email": u.email,
            "name": u.name,
            "role": getattr(u, "role", None) or "member",
            "integration_crm_company_id": getattr(u, "integration_crm_company_id", None),
            "created_at": u.created_at.isoformat() if u.created_at else "",
        }
        for u in rows
    ]


@router.patch("/users/{user_id}/role")
async def set_app_user_role(
    user_id: int,
    body: SetUserRoleBody,
    db: DBSession,
    actor: User = Depends(get_current_user),
):
    """Change le rôle (admin, membre, setter, closer).

    Un administrateur ne peut pas modifier le compte d’un **autre** administrateur.
    """
    target = await db.get(User, user_id)
    if not target:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable.")

    t_role = getattr(target, "role", None) or ROLE_MEMBER
    if target.id != actor.id and t_role == ROLE_ADMIN:
        raise HTTPException(
            status_code=403,
            detail="Les administrateurs ne peuvent pas modifier le rôle d’un autre administrateur.",
        )

    if body.role == ROLE_ADMIN:
        target.role = ROLE_ADMIN
        target.integration_crm_company_id = None
        await db.flush()
        return {"ok": True, "id": target.id, "role": target.role}

    if body.role not in _WORKSPACE_ROLES:
        raise HTTPException(status_code=400, detail="Rôle invalide.")

    if target.id == actor.id:
        raise HTTPException(
            status_code=400,
            detail="Vous ne pouvez pas retirer votre propre rôle administrateur.",
        )
    target.role = body.role
    await db.flush()
    return {"ok": True, "id": target.id, "role": target.role}


@router.patch("/users/{user_id}/integration-crm-company")
async def set_user_integration_crm_company(
    user_id: int,
    body: SetUserIntegrationCrmCompanyBody,
    db: DBSession,
    actor: User = Depends(get_current_user),
):
    """Associe une entreprise CrmNexus (liste intégration) au collaborateur — membre, setter, closer, setter_closer."""
    target = await db.get(User, user_id)
    if not target:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable.")

    t_role = normalize_role(getattr(target, "role", None))
    if target.id != actor.id and t_role == ROLE_ADMIN:
        raise HTTPException(
            status_code=403,
            detail="Les administrateurs ne peuvent pas modifier un autre administrateur.",
        )
    raw = body.integration_crm_company_id
    if t_role == ROLE_ADMIN:
        if raw is not None and str(raw).strip():
            raise HTTPException(
                status_code=400,
                detail="Les comptes administrateur ne sont pas rattachés à une entreprise CRM.",
            )
        target.integration_crm_company_id = None
        await db.flush()
        return {
            "ok": True,
            "id": target.id,
            "integration_crm_company_id": target.integration_crm_company_id,
        }

    if raw is None or (isinstance(raw, str) and not raw.strip()):
        target.integration_crm_company_id = None
    else:
        s = raw.strip()
        if len(s) > 128:
            raise HTTPException(status_code=400, detail="integration_crm_company_id trop long.")
        if t_role not in _CRM_COMPANY_ASSIGNABLE_ROLES:
            raise HTTPException(status_code=400, detail="Rôle non éligible à une entreprise CRM.")
        target.integration_crm_company_id = s

    await db.flush()
    return {
        "ok": True,
        "id": target.id,
        "integration_crm_company_id": target.integration_crm_company_id,
    }

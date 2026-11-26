"""
Seed / mise à jour des scripts CallNexus Golden (v1.0) — 24 entrées : 3 secteurs × 4 hooks × setter/closer.

Upsert par clé naturelle (sector, hook_index, role_target) pour mettre à jour le contenu
sur les bases existantes sans casser les FK `script_used_id`.
"""
from __future__ import annotations

from sqlalchemy import select

from db.models.sales_script import SalesScript
from db.session import AsyncSessionLocal

from services.sales_script_golden import golden_rows


async def seed_sales_scripts() -> None:
    """Insère ou met à jour les scripts Golden (même clé = même ligne, contenu rafraîchi)."""
    rows = golden_rows()
    async with AsyncSessionLocal() as db:
        for spec in rows:
            q = await db.execute(
                select(SalesScript).where(
                    SalesScript.sector == spec["sector"],
                    SalesScript.hook_index == spec["hook_index"],
                    SalesScript.role_target == spec["role_target"],
                )
            )
            matches = list(q.scalars().all())
            if len(matches) >= 1:
                row = matches[0]
                row.variant_label = spec["variant_label"]
                row.content = spec["content"]
                row.is_active = spec.get("is_active", True)
            else:
                db.add(
                    SalesScript(
                        sector=spec["sector"],
                        role_target=spec["role_target"],
                        hook_index=spec["hook_index"],
                        variant_label=spec["variant_label"],
                        content=spec["content"],
                        is_active=spec.get("is_active", True),
                    )
                )
        await db.commit()

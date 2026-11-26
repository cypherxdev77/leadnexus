"""Comptage des marquages « prometteur » : événements et cumul uniquement à l’entrée dans la catégorie."""
from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from db.base import utcnow
from db.models.user_performance import PrometteurProductivityEvent, UserPerformance

PROMETTEUR = "prometteur"


async def _ensure_user_performance(db: AsyncSession, user_id: int) -> UserPerformance:
    row = await db.get(UserPerformance, user_id)
    if row is None:
        row = UserPerformance(user_id=user_id)
        db.add(row)
        await db.flush()
    return row


async def record_prometteur_mark_if_entered(
    db: AsyncSession,
    *,
    user_id: int,
    classification_id: int,
    prev_filtre: str,
    new_filtre: str,
) -> None:
    """
    Incrémente le cumul et enregistre un événement **uniquement** lorsqu’un lead
    passe **en** catégorie « prometteur » (y compris depuis une autre colonne).

    Aucun enregistrement lors d’une sortie de prometteur ou d’une suppression :
    le nombre de fiches **actuellement** prometteur reste donné par la table de classement (COUNT).
    """
    if prev_filtre == new_filtre:
        return
    was_p = prev_filtre == PROMETTEUR
    is_p = new_filtre == PROMETTEUR
    if was_p or not is_p:
        return

    perf = await _ensure_user_performance(db, user_id)
    now = utcnow()
    db.add(
        PrometteurProductivityEvent(
            user_id=user_id,
            classification_id=classification_id,
            event_type="entered",
            created_at=now,
        )
    )
    perf.lifetime_prometteur_enters += 1
    perf.updated_at = now


async def count_task_columns(db: AsyncSession, user_id: int) -> dict[str, int]:
    from db.models.task import Task

    out = {"todo": 0, "doing": 0, "done": 0}
    r = await db.execute(
        select(Task.column, func.count(Task.id)).where(Task.user_id == user_id).group_by(Task.column)
    )
    for col, n in r.all():
        if col in out:
            out[col] = int(n)
    return out


async def count_prometteur_marks_since(
    db: AsyncSession,
    *,
    user_id: int | None,
    since,
) -> int:
    """Nombre d’événements « entered » (marquages prometteur) depuis `since`. Tous membres si user_id is None."""
    q = select(func.count(PrometteurProductivityEvent.id)).where(
        PrometteurProductivityEvent.event_type == "entered",
        PrometteurProductivityEvent.created_at >= since,
    )
    if user_id is not None:
        q = q.where(PrometteurProductivityEvent.user_id == user_id)
    r = await db.execute(q)
    return int(r.scalar_one() or 0)

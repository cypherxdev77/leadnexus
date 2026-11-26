"""Tâches Kanban — une liste par utilisateur connecté."""
from __future__ import annotations

import json
import re
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator, model_validator
from sqlalchemy import delete, func, select

from app.auth_deps import get_current_user
from app.dependencies import DBSession
from db.models.task import Task
from db.models.user import User

router = APIRouter(prefix="/tasks", tags=["tasks"])

COLS = frozenset({"todo", "doing", "done"})
PRIOS = frozenset({"normal", "high", "low"})
MAX_TAGS = 20
MAX_TAG_LEN = 120
# Virgules « classiques », virgules typographiques (U+FF0C), point-virgule, retours ligne
_TAG_SPLIT = re.compile(r"[,，;；\r\n]+")


def split_tags_string(s: str) -> list[str]:
    """Découpe une saisie libre en tags (même logique que le frontend)."""
    s = (s or "").strip()
    if not s:
        return []
    return [p.strip() for p in _TAG_SPLIT.split(s) if p.strip()]


def normalize_tags(raw: list[str] | None) -> list[str]:
    """Nettoie, déduplique (insensible à la casse), limite longueur et nombre."""
    if not raw:
        return []
    seen: set[str] = set()
    out: list[str] = []
    for s in raw:
        t = (s or "").strip()
        if not t or len(t) > MAX_TAG_LEN:
            continue
        k = t.casefold()
        if k in seen:
            continue
        seen.add(k)
        out.append(t)
        if len(out) >= MAX_TAGS:
            break
    return out


def _task_tags_for_api(t: Task) -> list[str]:
    """Lit `tags` (JSON liste) ; si absent/NULL uniquement, retombe sur l’ancienne colonne `tag`."""
    tags_val = getattr(t, "tags", None)
    if isinstance(tags_val, (list, tuple)):
        return normalize_tags([str(x) for x in tags_val])
    if isinstance(tags_val, str):
        s = tags_val.strip()
        if not s or s in ("[]", "null"):
            return []
        try:
            parsed = json.loads(s)
            if isinstance(parsed, list):
                return normalize_tags([str(x) for x in parsed])
            return normalize_tags([str(parsed)])
        except (json.JSONDecodeError, TypeError):
            return normalize_tags(split_tags_string(s))
    old = getattr(t, "tag", None)
    if old and str(old).strip():
        return normalize_tags([str(old).strip()])
    return []


class TaskOut(BaseModel):
    id: int
    title: str
    description: str | None
    column: str
    priority: str
    due_date: str | None
    tags: list[str]
    position: int
    created_at: str
    updated_at: str


def _task_to_out(t: Task) -> TaskOut:
    return TaskOut(
        id=t.id,
        title=t.title,
        description=t.description,
        column=t.column,
        priority=t.priority,
        due_date=t.due_date.isoformat() if t.due_date else None,
        tags=_task_tags_for_api(t),
        position=t.position,
        created_at=t.created_at.isoformat() if t.created_at else "",
        updated_at=t.updated_at.isoformat() if t.updated_at else "",
    )


def _coerce_tags_field(v: object) -> list[str]:
    """Accepte list, tuple, chaîne « a, b » ou JSON — évite qu’un seul string soit traité comme une liste de caractères."""
    if v is None:
        return []
    if isinstance(v, str):
        s = v.strip()
        if not s:
            return []
        if s.startswith("["):
            try:
                j = json.loads(s)
                if isinstance(j, list):
                    return [str(x) for x in j]
            except (json.JSONDecodeError, TypeError):
                pass
        return split_tags_string(s)
    if isinstance(v, (list, tuple)):
        out: list[str] = []
        for x in v:
            xs = str(x).strip() if x is not None else ""
            if not xs:
                continue
            if _TAG_SPLIT.search(xs):
                out.extend(split_tags_string(xs))
            else:
                out.append(xs)
        return out
    return []


class TaskCreateBody(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    description: str | None = Field(None, max_length=20_000)
    column: str = "todo"
    priority: str = "normal"
    due_date: datetime | None = None
    tags: list[str] = Field(default_factory=list)
    """Ancien corps d’API : un seul libellé ; fusionné dans `tags` si présent."""
    tag: str | None = Field(None, max_length=120)

    @field_validator("tags", mode="before")
    @classmethod
    def _tags_create(cls, v: object) -> list[str]:
        return _coerce_tags_field(v)

    @model_validator(mode="after")
    def _merge_legacy_tag_create(self) -> TaskCreateBody:
        extra = (self.tag or "").strip()
        if extra:
            merged = normalize_tags(list(self.tags) + split_tags_string(extra))
            object.__setattr__(self, "tags", merged)
        else:
            object.__setattr__(self, "tags", normalize_tags(list(self.tags)))
        return self


class TaskPatchBody(BaseModel):
    title: str | None = Field(None, min_length=1, max_length=500)
    description: str | None = None
    column: str | None = None
    priority: str | None = None
    due_date: datetime | None = None
    tags: list[str] | None = None
    tag: str | None = Field(None, max_length=120)
    position: int | None = None

    @field_validator("tags", mode="before")
    @classmethod
    def _tags_patch(cls, v: object) -> list[str] | None:
        if v is None:
            return None
        return _coerce_tags_field(v)

    @model_validator(mode="after")
    def _merge_legacy_tag_patch(self) -> TaskPatchBody:
        if self.tag is not None and str(self.tag).strip():
            base = list(self.tags) if self.tags is not None else []
            object.__setattr__(self, "tags", normalize_tags(base + split_tags_string(str(self.tag))))
        elif self.tags is not None:
            object.__setattr__(self, "tags", normalize_tags(list(self.tags)))
        return self


@router.get("", response_model=list[TaskOut])
async def list_tasks(db: DBSession, user: User = Depends(get_current_user)):
    result = await db.execute(
        select(Task)
        .where(Task.user_id == user.id)
        .order_by(Task.column.asc(), Task.position.asc(), Task.id.asc())
    )
    rows = result.scalars().all()
    return [_task_to_out(t) for t in rows]


@router.post("", response_model=TaskOut)
async def create_task(
    body: TaskCreateBody,
    db: DBSession,
    user: User = Depends(get_current_user),
):
    col = body.column if body.column in COLS else "todo"
    prio = body.priority if body.priority in PRIOS else "normal"
    r = await db.execute(
        select(func.max(Task.position)).where(Task.user_id == user.id, Task.column == col)
    )
    mx = r.scalar_one_or_none()
    next_pos = (int(mx) + 1) if mx is not None else 0
    tag_list = normalize_tags(body.tags)
    t = Task(
        user_id=user.id,
        title=body.title.strip(),
        description=body.description.strip() if body.description else None,
        column=col,
        priority=prio,
        due_date=body.due_date,
        tags=tag_list,
        position=next_pos,
    )
    db.add(t)
    await db.flush()
    await db.refresh(t)
    return _task_to_out(t)


@router.patch("/{task_id}", response_model=TaskOut)
async def patch_task(
    task_id: int,
    body: TaskPatchBody,
    db: DBSession,
    user: User = Depends(get_current_user),
):
    t = await db.get(Task, task_id)
    if not t or t.user_id != user.id:
        raise HTTPException(status_code=404, detail="Tâche introuvable.")
    data = body.model_dump(exclude_unset=True)
    if "title" in data:
        t.title = (body.title or "").strip()
        if not t.title:
            raise HTTPException(status_code=400, detail="Le titre ne peut pas être vide.")
    if "description" in data:
        t.description = body.description.strip() if body.description else None
    if "column" in data:
        if body.column not in COLS:
            raise HTTPException(status_code=400, detail="Colonne invalide.")
        t.column = body.column  # type: ignore[assignment]
    if "priority" in data:
        if body.priority not in PRIOS:
            raise HTTPException(status_code=400, detail="Priorité invalide.")
        t.priority = body.priority  # type: ignore[assignment]
    if "due_date" in data:
        t.due_date = body.due_date
    # exclude_unset=True omet parfois `tags` après fusion `tag` → `tags` dans le model_validator
    tags_in_request = "tags" in data or (
        body.tag is not None and str(body.tag).strip() != ""
    )
    if tags_in_request:
        raw_tags = body.tags if body.tags is not None else []
        t.tags = normalize_tags(list(raw_tags))
    if "position" in data and body.position is not None:
        t.position = body.position
    await db.flush()
    await db.refresh(t)
    return _task_to_out(t)


@router.delete("/{task_id}")
async def delete_task(
    task_id: int,
    db: DBSession,
    user: User = Depends(get_current_user),
):
    t = await db.get(Task, task_id)
    if not t or t.user_id != user.id:
        raise HTTPException(status_code=404, detail="Tâche introuvable.")
    await db.execute(delete(Task).where(Task.id == task_id, Task.user_id == user.id))
    return {"ok": True}

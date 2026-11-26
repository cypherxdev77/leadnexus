"""
Module: app/api/websocket
Description: Connexions WebSocket pour les events temps réel (pipeline, logs).
             ConnectionManager gère les clients connectés et le broadcast.
"""
from __future__ import annotations
import asyncio
import contextlib
import json
import logging
from datetime import datetime, timezone
from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.auth import decode_access_token
from app.auth_deps import is_workspace_non_admin
from db.models.user import User
from db.session import AsyncSessionLocal

router = APIRouter(tags=["websocket"])
logger = logging.getLogger("leadsqg.ws")


class ConnectionManager:
    """Gestionnaire de connexions WebSocket actives."""

    def __init__(self) -> None:
        self._connections: list[WebSocket] = []

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self._connections.append(ws)
        logger.info("WS client connected. Total: %d", len(self._connections))

    def disconnect(self, ws: WebSocket) -> None:
        if ws in self._connections:
            self._connections.remove(ws)

    def connection_count(self) -> int:
        return len(self._connections)

    async def broadcast(self, event_type: str, data: dict) -> None:
        message = json.dumps({
            "type": event_type,
            "data": data,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        })
        dead: list[WebSocket] = []
        for ws in self._connections:
            try:
                await ws.send_text(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)

    async def send_to(self, ws: WebSocket, event_type: str, data: dict) -> None:
        await ws.send_json({
            "type": event_type, "data": data,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        })


ws_manager = ConnectionManager()

# Clients authentifiés (setter / closer / member) — sync listes & compteurs entre postes.
member_workspace_manager = ConnectionManager()


class SseConnectionManager:
    """Gestionnaire de connexions SSE (Server-Sent Events) — alternative HTTP au WebSocket.
    Fonctionne à travers Nginx sans configuration supplémentaire grâce au header X-Accel-Buffering."""

    def __init__(self) -> None:
        self._queues: list[asyncio.Queue[str]] = []

    def connect(self) -> "asyncio.Queue[str]":
        # File bornée : évite une croissance mémoire si un client SSE cesse de consommer (onglet gelé).
        q: asyncio.Queue[str] = asyncio.Queue(maxsize=64)
        self._queues.append(q)
        return q

    def disconnect(self, q: "asyncio.Queue[str]") -> None:
        if q in self._queues:
            self._queues.remove(q)

    def connection_count(self) -> int:
        return len(self._queues)

    async def broadcast(self, event_type: str, data: dict) -> None:
        msg = json.dumps({
            "type": event_type,
            "data": data,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        })
        for q in list(self._queues):
            with contextlib.suppress(asyncio.QueueFull):
                q.put_nowait(msg)


member_workspace_sse_manager = SseConnectionManager()


class WSLogHandler(logging.Handler):
    """Handler qui diffuse les logs Python vers tous les clients WebSocket connectés."""

    def __init__(self, manager: ConnectionManager) -> None:
        super().__init__()
        self._manager = manager
        self.setFormatter(logging.Formatter("%(asctime)s [%(name)s] %(message)s", "%H:%M:%S"))

    def emit(self, record: logging.LogRecord) -> None:
        msg = self.format(record)
        try:
            loop = asyncio.get_running_loop()
            loop.create_task(self._manager.broadcast("log", {
                "level": record.levelname,
                "logger": record.name,
                "message": msg,
            }))
        except RuntimeError:
            pass


def setup_ws_log_handler() -> None:
    """Attache le handler WS au logger racine 'leadsqg'."""
    root = logging.getLogger("leadsqg")
    root.addHandler(WSLogHandler(ws_manager))


_PING_INTERVAL = 25  # secondes — en dessous du timeout nginx (60s)


async def _keepalive(websocket: WebSocket) -> None:
    """Envoie un ping toutes les _PING_INTERVAL secondes pour maintenir la connexion."""
    while True:
        await asyncio.sleep(_PING_INTERVAL)
        try:
            await websocket.send_text(json.dumps({"type": "ping"}))
        except Exception:
            break


@router.websocket("/ws/pipeline")
async def pipeline_ws(websocket: WebSocket):
    await ws_manager.connect(websocket)
    ping_task = asyncio.create_task(_keepalive(websocket))
    try:
        while True:
            await websocket.receive_text()
    except (WebSocketDisconnect, Exception):
        pass
    finally:
        ping_task.cancel()
        ws_manager.disconnect(websocket)


@router.websocket("/ws/logs")
async def logs_ws(websocket: WebSocket):
    await ws_manager.connect(websocket)
    ping_task = asyncio.create_task(_keepalive(websocket))
    try:
        while True:
            await websocket.receive_text()
    except (WebSocketDisconnect, Exception):
        pass
    finally:
        ping_task.cancel()
        ws_manager.disconnect(websocket)


@router.websocket("/ws/member")
async def member_workspace_ws(websocket: WebSocket):
    token = websocket.query_params.get("token")
    if not token:
        await websocket.close(code=1008)
        return

    user_id = decode_access_token(token)
    if not user_id:
        await websocket.close(code=1008)
        return

    async with AsyncSessionLocal() as session:
        user = await session.get(User, int(user_id))
        if not user:
            await websocket.close(code=1008)
            return
        role = getattr(user, "role", None) or "member"
        if not is_workspace_non_admin(role):
            await websocket.close(code=1008)
            return

    await member_workspace_manager.connect(websocket)
    logger.info(
        "WS member client connected. Total: %d",
        member_workspace_manager.connection_count(),
    )
    ping_task = asyncio.create_task(_keepalive(websocket))
    try:
        while True:
            await websocket.receive_text()
    except (WebSocketDisconnect, Exception):
        pass
    finally:
        ping_task.cancel()
        member_workspace_manager.disconnect(websocket)

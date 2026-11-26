#!/usr/bin/env bash
# Script de démarrage du projet LeadNexus
# Usage: ./start.sh [backend|frontend|all|prod] [--bg]
#   backend|frontend : lance en avant-plan (ou en arrière-plan si --bg)
#   all (défaut)     : lance backend + frontend en arrière-plan (mode dev)
#   prod             : build frontend puis lance tout en production (pour leadnexus.fr)

set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/frontend"
PID_BACKEND="$ROOT/.backend.pid"
PID_FRONTEND="$ROOT/.frontend.pid"

# Dev : ne pas surveiller tests/ — un reload pendant des connexions SSE longues peut bloquer
# le shutdown (« Waiting for connections to close ») et empêcher /health de répondre.
UVICORN_DEV_RELOAD=(--reload --reload-exclude 'tests/**')

# ─── DEV ────────────────────────────────────────────────────────────────────

start_backend_foreground() {
  echo "→ Démarrage du backend (port 8000, dev)..."
  cd "$BACKEND"
  if [ ! -d ".venv" ]; then
    echo "Erreur: .venv introuvable dans backend/. Créez-le avec: python3 -m venv .venv && source .venv/bin/activate && pip install -e \".[dev]\""
    exit 1
  fi
  source .venv/bin/activate
  mkdir -p "$ROOT/data"
  uvicorn app.main:app --host 0.0.0.0 --port 8000 "${UVICORN_DEV_RELOAD[@]}"
}

start_frontend_foreground() {
  echo "→ Démarrage du frontend (port 26000, dev)..."
  cd "$FRONTEND"
  [ ! -d "node_modules" ] && bun install
  [ ! -f ".env.local" ] && cp .env.example .env.local 2>/dev/null || true
  bun run dev
}

start_backend_background() {
  echo "→ Démarrage du backend en arrière-plan (port 8000, dev)..."
  cd "$BACKEND"
  if [ ! -d ".venv" ]; then
    echo "Erreur: .venv introuvable dans backend/. Créez-le avec: python3 -m venv .venv && source .venv/bin/activate && pip install -e \".[dev]\""
    exit 1
  fi
  source .venv/bin/activate
  mkdir -p "$ROOT/data"
  nohup uvicorn app.main:app --host 0.0.0.0 --port 8000 "${UVICORN_DEV_RELOAD[@]}" > "$ROOT/backend.log" 2>&1 &
  echo $! > "$PID_BACKEND"
  echo "   PID: $(cat "$PID_BACKEND")"
}

start_frontend_background() {
  echo "→ Démarrage du frontend en arrière-plan (port 26000, dev)..."
  cd "$FRONTEND"
  [ ! -d "node_modules" ] && bun install
  [ ! -f ".env.local" ] && cp .env.example .env.local 2>/dev/null || true
  nohup bun run dev > "$ROOT/frontend.log" 2>&1 &
  echo $! > "$PID_FRONTEND"
  echo "   PID: $(cat "$PID_FRONTEND")"
}

# ─── PRODUCTION (leadnexus.fr) ───────────────────────────────────────────────

start_backend_prod() {
  echo "→ Démarrage du backend en production (port 8000)..."
  cd "$BACKEND"
  if [ ! -d ".venv" ]; then
    echo "Erreur: .venv introuvable dans backend/."
    exit 1
  fi
  source .venv/bin/activate
  mkdir -p "$ROOT/data"
  # Mode production : logs SQL désactivés, cohérent avec app/config.py
  export ENVIRONMENT="${ENVIRONMENT:-production}"
  # SQLite : un seul processus évite la contention d’écriture entre workers (stabilité 24h+).
  # Multi-workers + SQLite peut provoquer des attentes ou des erreurs sous charge ; préférer Postgres si besoin de parallélisme API.
  nohup uvicorn app.main:app \
    --host 127.0.0.1 \
    --port 8000 \
    --workers 4 \
    --timeout-keep-alive 75 \
    > "$ROOT/backend.log" 2>&1 &
  echo $! > "$PID_BACKEND"
  echo "   PID backend: $(cat "$PID_BACKEND")"
}

start_frontend_prod() {
  echo "→ Build du frontend Next.js (production)..."
  cd "$FRONTEND"
  [ ! -d "node_modules" ] && bun install
  # Ne pas copier .env.example → .env.local ici : en prod, .env.local surcharge .env.production
  # et pourrait laisser ws://localhost pour les WebSockets. Les variables ci‑dessous priment sur les fichiers.
  export BACKEND_URL="${BACKEND_URL:-http://127.0.0.1:8000}"
  export NEXT_PUBLIC_WS_URL="${NEXT_PUBLIC_WS_URL:-wss://leadnexus.fr}"
  export PORT="${PORT:-26000}"
  echo "   BACKEND_URL=$BACKEND_URL (proxy /api côté Next)"
  echo "   NEXT_PUBLIC_WS_URL=$NEXT_PUBLIC_WS_URL (WebSocket direct navigateur → même hôte public)"
  bun run build
  echo "→ Démarrage du frontend en production (port $PORT)..."
  nohup bun run start > "$ROOT/frontend.log" 2>&1 &
  echo $! > "$PID_FRONTEND"
  echo "   PID frontend: $(cat "$PID_FRONTEND")"
}

# ─── DISPATCH ────────────────────────────────────────────────────────────────

MODE="${1:-all}"
BG="${2:-}"

case "$MODE" in
  backend)
    if [ "$BG" = "--bg" ]; then
      start_backend_background
      echo ""
      echo "Backend : http://localhost:8000/docs"
    else
      start_backend_foreground
    fi
    ;;
  frontend)
    if [ "$BG" = "--bg" ]; then
      start_frontend_background
      echo ""
      echo "Frontend : http://localhost:26000"
    else
      start_frontend_foreground
    fi
    ;;
  all)
    echo "LeadNexus — Démarrage complet dev (arrière-plan)"
    start_backend_background
    start_frontend_background
    echo ""
    echo "PIDs : backend $(cat "$PID_BACKEND"), frontend $(cat "$PID_FRONTEND")"
    echo "Backend  : http://localhost:8000/docs"
    echo "Frontend : http://localhost:26000"
    echo "Logs : $ROOT/backend.log, $ROOT/frontend.log"
    echo "Arrêt : ./stop.sh"
    ;;
  prod)
    echo "LeadNexus — Démarrage PRODUCTION (leadnexus.fr)"
    echo "Backend  : 127.0.0.1:8000  →  /api/"
    echo "Frontend : 127.0.0.1:26000 →  /"
    echo ""
    start_backend_prod
    start_frontend_prod
    echo ""
    echo "PIDs : backend $(cat "$PID_BACKEND"), frontend $(cat "$PID_FRONTEND")"
    echo "Logs : $ROOT/backend.log, $ROOT/frontend.log"
    echo "Site  : https://leadnexus.fr"
    echo "Arrêt : ./stop.sh"
    ;;
  *)
    echo "Usage: ./start.sh [backend|frontend|all|prod] [--bg]"
    echo "  backend   — lance le backend (avant-plan, ou --bg pour arrière-plan)"
    echo "  frontend  — lance le frontend (avant-plan, ou --bg pour arrière-plan)"
    echo "  all       — lance les deux en arrière-plan dev (défaut)"
    echo "  prod      — build + lance en production pour leadnexus.fr"
    exit 1
    ;;
esac

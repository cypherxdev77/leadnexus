#!/usr/bin/env bash
# Arrêt des services LeadsQG (backend et/ou frontend)
# Usage: ./stop.sh [backend|frontend|all]

set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"
PID_BACKEND="$ROOT/.backend.pid"
PID_FRONTEND="$ROOT/.frontend.pid"

# Tue tous les processus sur un port donné (SIGTERM puis SIGKILL si besoin)
kill_by_port() {
  local port="$1"
  local pids
  # ss est plus fiable que lsof pour trouver les PIDs écoutant sur un port
  pids=$(ss -tlnp "sport = :$port" 2>/dev/null | grep -oP 'pid=\K[0-9]+' || true)
  # fallback fuser si ss ne donne rien
  if [ -z "$pids" ]; then
    pids=$(fuser "${port}/tcp" 2>/dev/null || true)
  fi
  [ -z "$pids" ] && return 1
  for pid in $pids; do
    kill "$pid" 2>/dev/null || true
  done
  sleep 2
  pids=$(ss -tlnp "sport = :$port" 2>/dev/null | grep -oP 'pid=\K[0-9]+' || true)
  for pid in $pids; do
    kill -9 "$pid" 2>/dev/null || true
  done
  return 0
}

# Arrêt complet : tue le PID du fichier SI présent, puis force kill by port
# (un ancien processus peut survivre si le fichier PID pointait vers une instance morte)
stop_service() {
  local label="$1"
  local pid_file="$2"
  local port="$3"

  if [ -f "$pid_file" ]; then
    local pid
    pid=$(cat "$pid_file")
    rm -f "$pid_file"
    if kill "$pid" 2>/dev/null; then
      echo "→ Arrêt de $label (PID $pid)..."
      sleep 1
      kill -9 "$pid" 2>/dev/null || true
    else
      echo "$label : PID $pid déjà mort."
    fi
  fi

  # Toujours vérifier le port — un zombie peut subsister
  if kill_by_port "$port"; then
    echo "→ Port $port libéré."
  fi
  echo "$label arrêté."
}

stop_backend()  { stop_service "Backend"  "$PID_BACKEND"  8000;  }
stop_frontend() { stop_service "Frontend" "$PID_FRONTEND" 26000; }

case "${1:-all}" in
  backend)  stop_backend ;;
  frontend) stop_frontend ;;
  all)
    stop_backend
    stop_frontend
    ;;
  *)
    echo "Usage: ./stop.sh [backend|frontend|all]"
    exit 1
    ;;
esac

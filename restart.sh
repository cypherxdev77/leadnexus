#!/usr/bin/env bash
# Redémarrage des services LeadNexus
# Usage: ./restart.sh [backend|frontend|all|prod]

set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"

case "${1:-all}" in
  backend)
    "$ROOT/stop.sh" backend
    "$ROOT/start.sh" backend --bg
    ;;
  frontend)
    "$ROOT/stop.sh" frontend
    "$ROOT/start.sh" frontend --bg
    ;;
  all)
    "$ROOT/stop.sh" all
    "$ROOT/start.sh" all
    ;;
  prod)
    echo "LeadNexus — Redémarrage PRODUCTION (leadnexus.fr)"
    "$ROOT/stop.sh" all
    "$ROOT/start.sh" prod
    ;;
  *)
    echo "Usage: ./restart.sh [backend|frontend|all|prod]"
    exit 1
    ;;
esac

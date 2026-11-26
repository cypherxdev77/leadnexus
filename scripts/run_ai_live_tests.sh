#!/usr/bin/env bash
# Tests d'intégration Groq (appels réels). Nécessite GROQ_API_KEY.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/backend"
export PYTEST_VERBOSE_LOGS="${PYTEST_VERBOSE_LOGS:-1}"
exec uv run python -m pytest tests/integration/test_ai_service_live.py -v -s -m live_groq "$@"

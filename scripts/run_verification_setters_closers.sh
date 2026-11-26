#!/usr/bin/env bash
# Vérification automatisée : TypeScript + tests API setters/closers (SQLite temporaire).
# Usage : depuis la racine du dépôt : ./scripts/run_verification_setters_closers.sh
#
# Prérequis pytest : préfixez le PATH du venv sans écraser le système, ex. :
#   PATH="$PWD/backend/.venv/bin:$PATH" ./scripts/run_verification_setters_closers.sh
# (Si PATH ne contient que .venv/bin, /usr/bin/env ne trouve plus « bash ».)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/frontend"
echo "== tsc --noEmit =="
bunx tsc --noEmit
echo "== vitest (unit) =="
bun run test
cd "$ROOT/backend"

_run_pytest() {
  PYTHONPATH=. "$@" -m pytest tests/integration/test_setters_closers_features.py -v --tb=short
}

_run_pytest_load() {
  PYTHONPATH=. "$@" -m pytest tests/integration/test_concurrent_load.py -v --tb=short
}

echo "== pytest tests/integration/test_setters_closers_features.py =="
PY=""
for candidate in "$ROOT/backend/.venv/bin/python" "$ROOT/.venv/bin/python"; do
  if [ -x "$candidate" ] && "$candidate" -c "import pytest" 2>/dev/null; then
    PY=$candidate
    break
  fi
done

if [ -n "$PY" ]; then
  _run_pytest "$PY"
elif command -v uv >/dev/null 2>&1; then
  PYTHONPATH=. uv run python -m pytest tests/integration/test_setters_closers_features.py -v --tb=short
elif python3 -c "import pytest" 2>/dev/null; then
  _run_pytest python3
else
  echo "ERREUR : pytest n'est pas disponible." >&2
  echo "  Installez les dépendances dev du backend, par exemple :" >&2
  echo "    cd $ROOT/backend && python3 -m venv .venv && .venv/bin/pip install -e '.[dev]'" >&2
  echo "  Puis relancez ce script (le venv backend/.venv sera détecté automatiquement)." >&2
  exit 1
fi

echo "== pytest tests/integration/test_concurrent_load.py (bench lecture ~100 users) =="
if [ -n "$PY" ]; then
  _run_pytest_load "$PY"
elif command -v uv >/dev/null 2>&1; then
  PYTHONPATH=. uv run python -m pytest tests/integration/test_concurrent_load.py -v --tb=short
else
  _run_pytest_load python3
fi
echo "== grep smoke UI (MemberDashboard liens) =="
grep -q 'href="/member/leads' "$ROOT/frontend/components/dashboard/MemberDashboard.tsx" && echo "  MemberDashboard: liens /member/leads OK"
grep -q 'href="/tasks"' "$ROOT/frontend/components/dashboard/MemberDashboard.tsx" && echo "  MemberDashboard: liens /tasks OK"
echo "OK — vérifications automatisées terminées."
echo "Pour la checklist UI manuelle : docs/verification/SETTERS_CLOSERS_CHECKLIST.md"

#!/usr/bin/env bash
# Lance les tests Groq live depuis le dossier backend (équivalent à ../scripts/run_ai_live_tests.sh).
set -euo pipefail
cd "$(dirname "$0")"
exec bash ../scripts/run_ai_live_tests.sh "$@"

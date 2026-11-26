# Guide de Setup — LeadsQG

## Prérequis
- Python 3.11+
- [Bun](https://bun.sh) (runtime + paquets frontend ; `curl -fsSL https://bun.sh/install | bash`)
- uv (recommandé) ou pip
- Playwright browsers

## Setup Backend

```bash
cd backend
uv venv && source .venv/bin/activate  # ou python -m venv .venv
uv sync  # ou pip install -e ".[dev]"
playwright install chromium
cp ../.env.example .env  # Éditer avec vos valeurs
```

## Setup Frontend

```bash
cd frontend
bun install
cp .env.example .env.local
```

## Démarrage

**Backend** (port 8000) :
```bash
cd backend && uvicorn app.main:app --reload --reload-exclude 'tests/**' --port 8000
```
(`--reload-exclude tests/**` évite un reload sur les fichiers de tests/bench — avec des SSE ouverts, un reload intempestif peut bloquer le serveur ; voir `docs/deployment/504-GATEWAY-TIMEOUT.md`.)

**Frontend** (port 26000) :
```bash
cd frontend && bun run dev
```

## Commandes de dev

| Commande | Description |
|----------|-------------|
| `ruff check .` | Lint Python |
| `ruff format .` | Format Python |
| `mypy .` | Type-check Python |
| `pytest` | Tests Python |
| `bun run lint` | Lint TypeScript |
| `bun run format` | Format TypeScript |
| `bun run type-check` | Type-check TypeScript |

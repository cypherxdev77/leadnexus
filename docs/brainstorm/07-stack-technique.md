# 07 — Stack Technique

> Fichier : `07-stack-technique.md`  
> Priorité : Critique — décisions d'architecture non réversibles

---

## Vue d'ensemble de l'architecture

```
┌─────────────────────────────────────────────────────────┐
│                    CLIENT (Browser)                      │
│              http://[host]:26000                         │
└───────────────────────┬─────────────────────────────────┘
                        │ HTTP / WebSocket
┌───────────────────────▼─────────────────────────────────┐
│              FRONTEND — Next.js App Router               │
│              TypeScript strict, port 26000               │
│              Tailwind CSS + shadcn/ui                    │
│                                                          │
│  /app/[pages]/                                           │
│  /app/api/[...proxy] → Forward vers FastAPI             │
└───────────────────────┬─────────────────────────────────┘
                        │ HTTP (localhost interne)
┌───────────────────────▼─────────────────────────────────┐
│              BACKEND — FastAPI Python                    │
│              REST API + WebSocket                        │
│              Port interne (ex: 8000)                     │
│                                                          │
│  Routes API → Services → DB                             │
│  WebSocket → Événements pipeline temps réel             │
└──────┬────────────────┬────────────────┬────────────────┘
       │                │                │
┌──────▼──────┐  ┌──────▼──────┐  ┌──────▼──────┐
│  SQLite DB  │  │  Pipeline   │  │  Email      │
│  SQLAlchemy │  │  Playwright │  │  smtplib    │
│  Alembic    │  │  Workers    │  │  ProtonMail │
└─────────────┘  └─────────────┘  └─────────────┘
```

---

## Backend Python

### FastAPI
- **Version** : FastAPI ≥ 0.110
- **Rôle** : API REST + WebSocket, orchestration des services
- **Avantages** : async natif, typage Pydantic, docs auto (Swagger/OpenAPI), performant
- **Port interne** : 8000 (non exposé directement, proxié par Next.js)

### Playwright
- **Version** : playwright ≥ 1.40
- **Rôle** : scraping headless (Chromium)
- **Mode** : async (avec `async_playwright`)
- **Pool** : N workers configurables via `.env`

### SQLAlchemy + SQLite
- **SQLAlchemy** : ≥ 2.0 (style async avec `AsyncSession`)
- **SQLite** : mode WAL pour les writes concurrents
- **Alembic** : gestion des migrations
- **Évolutivité** : remplacement SQLite → PostgreSQL sans changer les modèles

### Celery (optionnel MVP) / asyncio
- **MVP** : `asyncio.TaskGroup` + `asyncio.Queue` (zéro dépendance externe)
- **V2** : Celery + Redis si volume dépasse 5 000 sites/jour

### smtplib
- **Rôle** : envoi emails SMTP (intégré Python, pas de lib externe)
- **Complément** : `email.mime` pour construire les messages
- **Alternative considérée** : `aiosmtplib` pour async natif → retenu pour la V2

### Outils qualité Python
| Outil | Usage |
|-------|-------|
| `ruff` | Linting + formatting (remplace black + flake8) |
| `mypy` | Typage statique strict |
| `pytest` | Tests unitaires et d'intégration |
| `pytest-asyncio` | Tests async |
| `pyproject.toml` | Configuration centralisée du projet |

---

## Frontend TypeScript

### Next.js App Router
- **Version** : Next.js ≥ 14
- **Mode** : App Router (server components + client components)
- **Port** : 26000 (configuré via `next.config.ts`)
- **Rendu** : principalement CSR pour le dashboard live, SSR pour les pages statiques

### Tailwind CSS + shadcn/ui
- **Tailwind** : ≥ 3.4 — utilitaire CSS, pas de CSS custom
- **shadcn/ui** : composants pré-stylés accessibles (Dialog, Table, Badge, etc.)
- **Icônes** : Lucide React

### SWR (data fetching)
- **SWR** : fetching + caching + revalidation automatique
- **Alternative** : React Query (TanStack Query) — plus puissant mais plus verbeux
- **Décision** : SWR pour le MVP (plus simple), migration TanStack si besoin

### Outils qualité TypeScript
| Outil | Usage |
|-------|-------|
| `TypeScript` | strict mode (`"strict": true`) |
| `ESLint` | Linting (config Next.js + custom) |
| `Prettier` | Formatting auto |
| `eslint-config-next` | Config ESLint pour Next.js |

---

## Proxy API (Next.js → FastAPI)

**Stratégie** : toutes les routes commençant par `/api/` dans Next.js sont des proxy routes qui forward vers FastAPI.

**Exemple** :
```
Frontend GET /api/leads?page=1
     ↓ (proxy route Next.js)
FastAPI GET http://localhost:8000/leads?page=1
     ↓
Réponse JSON → retournée au frontend
```

**Implémentation** : Route Handler Next.js avec `fetch` vers FastAPI  
**Avantages** :
- Frontend et API sur le même port (26000) → pas de CORS
- Un seul point d'entrée pour le client
- Possibilité d'ajouter auth/middleware côté Next.js plus tard

---

## Communication temps réel (WebSocket)

**Côté serveur** : FastAPI WebSocket (`/ws/pipeline`, `/ws/logs`)  
**Côté proxy** : Next.js route WebSocket forward  
**Côté client** : hook `useWebSocket` (native browser WebSocket)  

**Événements WebSocket** :
- `pipeline.status` : actif / pause / erreur
- `pipeline.job.completed` : nouveau lead généré
- `pipeline.job.failed` : erreur scraping
- `pipeline.queue.size` : longueur de la file
- `campaign.progress` : avancement d'une campagne email

---

## Variables d'environnement (`.env`)

```env
# Backend
DATABASE_URL=sqlite:///./data/leadsqg.db
BACKEND_PORT=8000
SCRAPING_WORKERS=4
SCRAPING_DELAY_MIN=1
SCRAPING_DELAY_MAX=5

# Frontend
NEXT_PUBLIC_API_URL=http://localhost:8000
PORT=26000

# Email ProtonMail
PROTONMAIL_SMTP_HOST=smtp.protonmail.ch
PROTONMAIL_SMTP_PORT=587
PROTONMAIL_SMTP_USER=
PROTONMAIL_SMTP_PASSWORD=<remplacer>
PROTONMAIL_FROM_NAME=LeadsQG
PROTONMAIL_FROM_EMAIL=

# Feature flags
ENABLE_PROXY_ROTATION=false
ENABLE_EXTERNAL_ENRICHMENT=false
```

---

## Démarrage du projet

```bash
# Backend
cd backend
pip install -e ".[dev]"
alembic upgrade head
uvicorn app.main:app --reload --port 8000

# Frontend (Bun — voir README racine)
cd frontend
bun install
bun run dev

# Ou avec un outil de process management :
# pm2 / supervisor / tmux
```

---

## Justifications des choix techniques

| Choix | Justification |
|-------|--------------|
| **FastAPI > Flask/Django** | Async natif, Pydantic, WebSocket intégré, OpenAPI auto |
| **Playwright > Selenium** | Plus stable, async natif, meilleure gestion des SPAs |
| **SQLite > PostgreSQL (MVP)** | Zéro config, portable, migration facile via SQLAlchemy |
| **Next.js > Vite+React** | Routing intégré, server components, proxy API natif |
| **SWR > React Query** | Plus simple, suffisant pour le MVP |
| **shadcn/ui > Material UI** | Léger, non-opinionated, Tailwind-natif |
| **smtplib > libs tierces** | Intégré Python, zéro dépendance, suffisant pour SMTP |
| **ruff > black+flake8** | Un seul outil, 10-100× plus rapide |

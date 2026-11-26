# LeadsQG — Dashboard de Gestion des Leads

> QG complet pour scraper, analyser, gérer et contacter des leads.  
> Port : **26000** | Stack : Python 3.11 + FastAPI + Next.js 15 + TypeScript

## Objectifs
- 1 500+ leads/jour (3 000–4 000 sites scrapés)
- Dashboard intuitif mobile + desktop
- Envoi email massif via ProtonMail
- Pipeline automatisé 100% de A à Z

## Stack technique

| Composant | Technologie |
|-----------|-------------|
| Backend | Python 3.11, FastAPI, SQLAlchemy 2.0 — **PostgreSQL** en prod (asyncpg, pool) ; **SQLite** possible en dev / rollback (WAL, `NullPool`) — voir [`docs/database/README.md`](docs/database/README.md) |
| Scraping | Playwright (Chromium headless) |
| Analyse | Module custom (scorer, validator, enricher) |
| Email | smtplib + Jinja2 + ProtonMail SMTP |
| Frontend | Next.js 15, React 19, TypeScript, Tailwind CSS 4, [Bun](https://bun.sh) (runtime + gestionnaire de paquets) |
| Port | 26000 (LAN + accès externe) |

### Prérequis frontend : Bun

Installer Bun (remplace Node.js + npm pour ce dépôt) :

```bash
curl -fsSL https://bun.sh/install | bash
```

Ensuite, ajoutez Bun au **PATH** (sinon la commande `bun` est introuvable) :

```bash
export PATH="$HOME/.bun/bin:$PATH"
bun --version
```

Ou rouvrez le terminal / exécutez `source ~/.bashrc` si l’installateur a déjà ajouté `~/.bun/bin` à votre profil.

Les scripts (`dev`, `build`, `lint`, `test`, etc.) sont définis dans [`frontend/package.json`](frontend/package.json). Depuis la **racine du dépôt**, vous pouvez lancer `bun run lint`, `bun run test`, etc. ([`package.json`](package.json) à la racine délègue vers `frontend/`). Sinon : `cd frontend && bun run lint`.

## Setup rapide

### 1. Backend Python

```bash
cd backend

# Créer l'environnement virtuel
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate

# Installer les dépendances
pip install -e ".[dev]"

# Installer Playwright
playwright install chromium

# Configurer l'environnement
cp ../.env.example .env
# Éditer .env avec vos credentials ProtonMail

# Créer le dossier data
mkdir -p ../data
```

### 2. Frontend TypeScript

```bash
cd frontend
bun install
cp .env.example .env.local
```

### 3. Démarrage

```bash
# Terminal 1 — Backend (port 8000)
cd backend && source .venv/bin/activate
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload --reload-exclude 'tests/**'

# (Alternative : à la racine, `./start.sh` lance backend + frontend en arrière-plan avec les mêmes options reload.)

# Terminal 2 — Frontend (port 26000)
cd frontend && bun run dev

# Accès : http://localhost:26000
```

En **production** avec **PostgreSQL**, `start.sh prod` peut lancer **plusieurs workers** uvicorn si besoin (`--workers N`) — plus de contention fichier unique. En **SQLite**, rester sur **un seul worker** — voir [`STATE.md`](STATE.md) (section charge & stabilité).

## Authentification

- **Connexion / Inscription** : page `/login` (template BizLink-style). Premier utilisateur créé via « Inscription ».
- Le token JWT est stocké en `localStorage` et envoyé dans le header `Authorization` pour les appels API.
- **Session glissante** : durée de vie du token **2 h** par défaut (`JWT_EXPIRE_HOURS`). Le frontend renouvelle silencieusement via **`POST /auth/refresh`** tant que l’utilisateur est actif (pas d’inactivité prolongée) ; sur **401**, une tentative de refresh est faite avant déconnexion. Pas de refresh token en base.
- **Déconnexion** : bouton dans la barre supérieure.

Variables optionnelles (backend `.env`, voir `backend/.env.example`) : `JWT_SECRET` (défaut : `change-me-in-production`), `JWT_EXPIRE_HOURS` (défaut : **2**), `JWT_INACTIVITY_MINUTES` (défaut : 60 — surtout documentaire ; logique d’inactivité côté client).

### Sync temps réel (espace membre)

Les appels REST passent par le proxy Next (`/api/...`). Les WebSockets (`/ws/member`, `/ws/logs`) pointent vers **l’hôte public** (`NEXT_PUBLIC_WS_URL`). En production, le fichier [`frontend/.env.production`](frontend/.env.production) fixe `wss://leadnexus.fr` et `BACKEND_URL=http://127.0.0.1:8000` pour le proxy côté serveur. Le script [`start.sh prod`](start.sh) exporte ces valeurs avant `next build` pour qu’elles priment sur un éventuel `.env.local` de développement.

Nginx : proxifier `/ws/` vers uvicorn (upgrade WebSocket) — voir [`deploy/nginx-leadnexus.example.conf`](deploy/nginx-leadnexus.example.conf).

En développement : `NEXT_PUBLIC_WS_URL=ws://localhost:8000` dans `.env.local` (voir `.env.example`).

## Reset de la base

En **development** uniquement : réinitialiser toutes les données liées aux leads (leads, tags, catégories, campagnes, jobs) :

- **Depuis l’app** : Dashboard → bouton « Réinitialiser la base (leads, tags, campagnes…) » (en bas du bloc Pipeline).
- **Depuis l’API** : `POST /api/admin/reset` (réponse `{ "ok": true, "message": "..." }`).

Les utilisateurs (table `users`) ne sont pas supprimés.

## Sauvegarde de la base (à tout moment)

Selon `DATABASE_URL` (`backend/.env` ou `.env` racine) :

- **PostgreSQL (prod)** : `pg_dump` (format custom) — pas besoin d’arrêter l’API pour un dump standard.
- **SQLite** : copie via l’API `sqlite3.backup()` (OK avec WAL).

```bash
python3 scripts/backup_db.py
# ou : ./scripts/backup_db.sh
```

Les fichiers vont dans `data/backups/` (`BACKUP_DIR` pour surcharger). Lister : `python3 scripts/backup_db.py --list`. Export d’un **fichier `.db`** depuis Postgres : `python3 scripts/export_pg_to_sqlite.py -o data/backups/export.db`.

Documentation : [`docs/database/BACKUP.md`](docs/database/BACKUP.md) ; état migration + dettes : [`docs/database/MIGRATION_POSTGRESQL_TODO.md`](docs/database/MIGRATION_POSTGRESQL_TODO.md).

## Commandes de développement

### Python

```bash
cd backend
ruff check .          # Lint
ruff format .         # Format
mypy app/             # Type-check
pytest                # Tests
pytest --cov          # Tests + couverture
```

### TypeScript

```bash
cd frontend
bun run lint          # ESLint 9 — config plate `eslint.config.mjs` (next/core-web-vitals + TypeScript)
bun run format        # Prettier
bun run type-check    # TypeScript strict (`tsc --noEmit`)
bun run test          # Vitest — tests unitaires (`*.test.ts` / `*.test.tsx`, voir `vitest.config.ts`)
bun run build         # Build production
```

### Vérification setters / closers (repo racine)

```bash
./scripts/run_verification_setters_closers.sh
```

Lance le type-check frontend, des tests d’intégration API ciblés et des contrôles grep documentés ; voir aussi `docs/verification/SETTERS_CLOSERS_CHECKLIST.md`.

## Structure du projet

```
Project/
├── .env.example           # Variables d'environnement
├── NAVIGATION.md          # Carte des docs racine + DB (point d'entrée)
├── README.md              # Ce fichier
├── backend/               # Python — FastAPI, scraping, analyse, email
│   ├── app/               # FastAPI — routes, schemas, config
│   ├── db/                # SQLAlchemy — modèles, session, repositories
│   ├── scraping/          # Pipeline Playwright — workers, scheduler, anti-ban
│   ├── analysis/          # Analyse leads — scorer, validator, enricher
│   ├── mailer/            # Email — SMTP, templates, campagnes
│   ├── services/          # Services singleton (pipeline)
│   └── tests/             # Tests unitaires et d'intégration
├── frontend/              # TypeScript — Next.js App Router
│   ├── app/               # Pages et routes proxy
│   ├── components/        # Composants réutilisables
│   └── lib/               # Types, API client, utilitaires
└── docs/                  # Documentation complète
    ├── api/               # Référence API REST
    ├── backend/           # Doc scraping et analyse
    ├── database/          # PostgreSQL prod, backup, migration (statut), scripts
    ├── db/                # Schéma de base de données (historique)
    ├── email/             # Système email ProtonMail
    └── deployment/        # Exposition réseau, PM2
```

## Variables d'environnement clés

Copier `.env.example` vers `.env` et remplir :

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | **Prod** : `postgresql+asyncpg://user:pass@127.0.0.1:5432/leadnexus` — **dev / rollback** : `sqlite+aiosqlite:///./data/leadsqg.db` — voir [`docs/database/README.md`](docs/database/README.md) |
| `PROTONMAIL_SMTP_HOST` | Hôte SMTP ProtonMail |
| `PROTONMAIL_SMTP_USER` | Email ProtonMail |
| `PROTONMAIL_SMTP_PASSWORD` | Mot de passe Bridge ou SMTP |
| `SCRAPING_WORKERS` | Nombre de workers Playwright (défaut: 4) |
| `BACKEND_URL` | URL backend pour le proxy frontend (défaut: `http://localhost:8000`) |
| `JWT_SECRET` | Secret pour les tokens JWT (auth) |
| `JWT_EXPIRE_HOURS` | Durée de vie du JWT en heures (défaut : 2) |
| `JWT_INACTIVITY_MINUTES` | Référence doc inactivité (défaut : 60) — politique appliquée côté frontend |
| `ENVIRONMENT` | `development` ou `production` (reset API désactivé en prod) |

## Documentation

- **[Carte des docs racine & liens DB](NAVIGATION.md)** — point d’entrée (PROJECT, STATE, CONTEXTE, migration)
- [Base de données — prod PostgreSQL, backup, rollback SQLite](docs/database/README.md)
- [WebSocket, sync espace membre & Nginx](docs/deployment/websocket-sync-nginx.md)
- [Rôles admin / setter / closer — référence complète](docs/member/ROLES_ET_FEATURES_COMPLET.md)
- [Référence API](docs/api/README.md)
- [Pipeline de Scraping](docs/backend/scraping.md)
- [Système Email](docs/email/README.md)
- [Schéma DB](docs/db/schema.md)
- [Guide Setup](docs/setup.md)
- [Exposition Réseau](docs/deployment/network.md)

# Contexte technique — LeadNexus

**Repères projet** : [NAVIGATION.md](NAVIGATION.md) (carte des docs) · [STATE.md](STATE.md) (jalons / backlog) · [PROJECT.md](PROJECT.md) (vision).

## Identifiants

- **Nom dépôt** : LeadNexus.
- **Nom produit (UI / README)** : LeadsQG — les deux coexistent ; le code et les prompts mentionnent parfois « Code Nexus » comme marque agence.

## Stack

| Zone | Techno |
|------|--------|
| API | Python 3.11+, FastAPI, SQLAlchemy 2 ; **PostgreSQL 16** en prod (asyncpg, pool — `backend/db/session.py`). **SQLite** reste supporté pour rollback / dev (aiosqlite, WAL, `NullPool`). Doc : `docs/database/` |
| Front | Next.js 15+, React 19, TypeScript, Tailwind 4, [Bun](https://bun.sh) (install + scripts ; lockfile `frontend/bun.lock`, scripts racine dans `package.json`) ; **middleware** (`frontend/middleware.ts`) : cookie de présence `ln_session` (non-HttpOnly, SameSite=Strict) posé au login pour éviter d’envoyer le shell app sans session côté Edge — le **JWT reste en `localStorage`** pour les appels `/api` |
| Scraping | Playwright (Chromium) |
| IA | Groq API (`groq` Python SDK), modèles configurables via settings |
| Temps réel | WebSocket FastAPI (`/ws/member`, `/ws/logs`, `/ws/pipeline`) — voir `docs/deployment/websocket-sync-nginx.md` |

## Réseau : API vs WebSocket

- **HTTP** : le navigateur appelle `https://<domaine>/api/...` ; Next.js proxifie vers uvicorn via `BACKEND_URL` (souvent `http://127.0.0.1:8000` sur le serveur).
- **WebSocket** : le client ouvre `wss://<domaine>/ws/...` sur **le même hôte public** ; Nginx (ou équivalent) doit router `/ws/` vers **uvicorn**, pas vers le serveur Next.js (port frontend, ex. 26000) — sinon la sync membre ne fonctionne pas. Exemple : `deploy/nginx-leadnexus.example.conf`.

## Espace membre & pipeline

- Inventaire détaillé des routes, permissions et fichiers : `docs/member/ROLES_ET_FEATURES_COMPLET.md`.
- Rôles : `admin`, `setter`, `closer`, `member` (legacy assimilé setter côté accès base + classement).
- Statuts leads (pipeline) : `nc`, `ct`, `pm`, `rdv`, `kol` (disqualifié) ; normalisation des anciennes valeurs en base (`rejected` → `kol`, etc.) dans `services/lead_pipeline.py` et filtres `lead_repo`.
- Classement persistant : `member_lead_classifications` ; exclusivité source lead pour les setters ; pool Prometteur + `assigned_closer_id` pour les closers.

## Base de données

- **Prod (VPS)** : `DATABASE_URL=postgresql+asyncpg://leadnexus:…@127.0.0.1:5432/leadnexus` — utilisateur et base dédiés, même instance PostgreSQL que d’autres projets (autres bases non touchées).
- **Rollback SQLite** : `DATABASE_URL=sqlite+aiosqlite:///./data/leadsqg.db` (`backend/app/config.py`).
- **Sauvegardes** : `python3 scripts/backup_db.py` ; export fichier `.db` : `scripts/export_pg_to_sqlite.py` — voir `docs/database/BACKUP.md`.
- **Historique migration** : `docs/database/MIGRATION_POSTGRESQL_TODO.md`.

## Configuration sensible

- Fichiers typiques : `backend/.env`, `.env` à la racine (voir `backend/app/config.py` — ordre de chargement).
- **Groq** : `GROQ_API_KEY` (obligatoire pour l’agent IA). Optionnel : `AI_MODEL_FAST`, `AI_MODEL_SMART` (défauts dans `config.py`).
- **JWT** : `JWT_SECRET` ; durée **`JWT_EXPIRE_HOURS`** (défaut **2 h** — plus de jetons 7 jours). **`JWT_INACTIVITY_MINUTES`** (défaut 60) : référence doc ; la règle « ne pas prolonger la session après X minutes sans activité » est appliquée **côté frontend** (`useTokenRefresh`). Endpoint **`POST /auth/refresh`** : émet un nouveau JWT tant que l’ancien est encore valide (pas de refresh token en base). Le client met à jour `localStorage` et tente un refresh sur **401** avant de rediriger vers `/login`.
- **Email** : ProtonMail / Bridge — variables `PROTONMAIL_*` selon `backend/.env.example`.
- **Front prod** : `NEXT_PUBLIC_WS_URL` (origine `wss://` pour les WebSockets), `BACKEND_URL` pour le proxy serveur — voir `frontend/.env.production` et `start.sh prod`.

## Décisions notables

- Analyses IA stockées en base (`ai_analyses`), batch avec état mémoire (`services/ai_service.py`).
- La synthèse attend un **JSON** `{ "synthesis", "issues" }` ; le code doit tolérer les réponses avec markdown ou texte avant le JSON (extracteur de premier objet JSON).
- **Sync membre** : après mutation, `broadcast_member_workspace` ; côté client `revalidateMemberWorkspace` / `applyRemoteMemberWorkspaceSync` + hook `useMemberWorkspaceSSE` (`frontend/hooks/useMemberWorkspaceSSE.ts`, voir `frontend/lib/member-workspace-revalidate.ts`).
- **Liste leads membre** : SWR avec `refreshInterval` ~30 s ; **pause** du polling tant qu’une modale est ouverte (`frontend/app/member/leads/page.tsx`) pour éviter re-renders parasites.

## Développement local — uvicorn (`--reload`)

- En dev, **`start.sh`** (sans `prod`) lance uvicorn avec **`--reload`** et **`--reload-exclude tests/**`**. Sans cette exclusion, modifier un fichier sous `backend/tests/` (benchmark Locust, tests d’intégration) peut déclencher un redémarrage ; le shutdown peut rester sur *Waiting for connections to close* tant que des connexions **SSE** longues sont ouvertes (ex. espace membre), et **`GET /health`** peut ne plus répondre jusqu’à redémarrage ou fermeture des clients.
- Si vous lancez uvicorn à la main, reprendre la même ligne que dans [`start.sh`](start.sh) ou au minimum `--reload-exclude 'tests/**'`.
- Diagnostic : [`docs/deployment/504-GATEWAY-TIMEOUT.md`](docs/deployment/504-GATEWAY-TIMEOUT.md) (section *Dev : curl sur /health bloque*).

## Documentation agent

- **Entrée générale** : [`NAVIGATION.md`](NAVIGATION.md) — liens entre README, PROJECT, STATE, CONTEXTE et dossier `docs/database/`.
- Notes de planification ou recherche : `docs/agent-notes/` (fichiers complémentaires si besoin).
- Base de données (PostgreSQL prod, backup, statut migration) : [`docs/database/README.md`](docs/database/README.md), [`docs/database/MIGRATION_POSTGRESQL_TODO.md`](docs/database/MIGRATION_POSTGRESQL_TODO.md).

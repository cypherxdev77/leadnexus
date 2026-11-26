# État du projet — LeadNexus

> Dernière mise à jour : 2026-04-06

**Repères** : [NAVIGATION.md](NAVIGATION.md) (carte des docs racine + base de données) · [CONTEXTE.md](CONTEXTE.md) (stack) · [PROJECT.md](PROJECT.md) (vision) · [UX_BACKLOG.md](UX_BACKLOG.md) (tâches UX restantes).

## Jalons

| Jalon | Statut |
|--------|--------|
| MVP dashboard + API | En cours |
| Agent IA Groq (synthèse + email) | Ajusté — parsing JSON tolérant + prompts / température (à valider en prod) |
| Documentation projet (PROJECT / STATE / CONTEXTE) | Fait — alignée espace membre + WS + prod |
| Doc DB : backup + migration PostgreSQL | Fait — PG 16 / DB `leadnexus`, Alembic, scripts migration & export ; doc [`docs/database/`](docs/database/README.md) + [`NAVIGATION.md`](NAVIGATION.md) |
| Migration PostgreSQL **en prod** (API + scraping + espace membre) | Fait — validation post-déploiement (nouveaux leads, accès setter/closer) ; fichier SQLite `backend/data/leadsqg.db` conservé pour rollback |
| Espace membre (classement, rôles setter/closer, compteurs sidebar) | Fait — comptes RDV / Disqualifié via API ; legacy statuts DB (`rejected` → `kol`) |
| Sync temps réel inter-postes (`/ws/member` + broadcast mutations) | Fait |
| Config production (`.env.production`, `start.sh prod`, exemple Nginx) | Fait |

## Travail en cours

- Validation manuelle : analyses IA sur plusieurs leads ; comportement WebSocket + Nginx en prod (`wss://`).
- Suite : charge réelle multi-utilisateurs sur PostgreSQL (pool, `max_connections`, option `--workers` uvicorn si besoin) — bench Locust + seed : `backend/tests/benchmark/` (voir en-têtes des scripts).

## Livré récemment — auth & UX leads (2026-04)

| Lot | Contenu |
|-----|---------|
| Session JWT glissante | Durée token **2 h** (`JWT_EXPIRE_HOURS`) ; `POST /auth/refresh` ; client : `useTokenRefresh` (activité, refresh ~15 min avant expiration si l’utilisateur n’est pas inactif depuis plus d’une heure) ; `api-fetch` : sur **401**, une tentative de refresh avant déconnexion |
| Page membre Leads | Polling SWR **en pause** (`refreshInterval: 0`) tant qu’une modale métier est ouverte (évite clignotement / réinitialisation des champs) |
| UX Leads & tutoriels (analyse → impl.) | Aide **Disponible vs Non contacté** (infobulle colonne base) ; **Déplacer** vers **Attente closing** depuis « À closer » (`delegate-to-closing-pool`) ; bouton **?** topbar sur `/member/leads` → didacticiel par rôle ; **onboarding admin** 3 écrans (localStorage) ; fil d’Ariane fiche membre ; titres **tutorial-lab** ; sidebar closer : libellé **Pools closing** ; tokens `M` pour pastille en ligne + bloc profil |

## Livré récemment — maintenance & stabilité (2026-04)

| Lot | Contenu |
|-----|---------|
| Paramètres | Page `/settings` sur `useAuthMe` + `mutate(AUTH_ME_KEY)` après profil / avatar / mot de passe ; stats base (PostgreSQL / SQLite) admin alignées sur `me` |
| Page membre Leads | Hooks extraits (`useMemberLeadsAuthMe`, URL, présence) ; modales + pagination importées depuis `components/member/leads/` ; fichier `app/member/leads/page.tsx` allégé |
| Observabilité | `devDebug` en dev pour rejets `memberPresenceApi` (hooks + `MemberLeadDetail`) |
| Lint | ESLint 9 — `frontend/eslint.config.mjs` (FlatCompat + `next/core-web-vitals` / `next/typescript`) ; `bun run lint` opérationnel |
| Tests unitaires frontend | Vitest (`bun run test`) — gates admin `computeAdminPagePhase`, `devDebug`, `modal-utils`, `member-pool-age` ; `vitest.config.ts` + exclusion `*.test.ts` du `tsc` app |
| Frontend runtime | [Bun](https://bun.sh) — `bun install` / `bun run` ; lockfile `frontend/bun.lock` ; [`package.json` racine](package.json) délègue vers `frontend/` (`bun run lint`, etc.) |

## Livré récemment — qualité & performance (2026-04)

| Lot | Contenu |
|-----|---------|
| Middleware Next.js | Cookie de présence `ln_session` (client) + `frontend/middleware.ts` : redirection Edge vers `/login` si absent ; pose du cookie au login ; effacement sur 401 / logout / expiration JWT côté `api-fetch`, Sidebar, settings, `useTokenRefresh` |
| Pages admin | `AdminPageGate` + `useAdminPageAccess` sur `/leads`, `/ai-agent`, `/campaigns`, `/pipeline`, `/tags`, `/categories` (aligné Membres / Scripts / Équipe) |
| Base centrale (membre) | Bandeau d’aide dismissible (`BASE_CENTRALE_EXCLUDE_HELP`) au-dessus des filtres — explique l’exclusion des leads déjà classés (`localStorage` `base_help_dismissed`) |
| API classement | **`GET /member/classement`** : réponse paginée `{ items, total, page, pages }`, query `page` (défaut 1) et `size` (défaut 50, max 200) ; dédup puis slice serveur ; client : `memberClassementApi.list`, `listAll` pour usages « pleine liste » (recherche globale, hooks) |
| Charge / bench | `tests/benchmark/README.md` — seed (`seed_bench_users.py`, ex. `--n 100`), Locust **GET**-heavy (pas d’écriture métier aléatoire), `tests/integration/test_concurrent_load.py` (~100 users, 400 requêtes lecture ASGI, DB seedée en fiches `SELECT`) |
| Dev uvicorn (`start.sh` sans `prod`) | `--reload` + **`--reload-exclude tests/**`** — évite un reload sur édition sous `backend/tests/` (bench, intégration) qui, avec des **SSE** ouverts, pouvait bloquer le shutdown et **`/health`** ; voir [`docs/deployment/504-GATEWAY-TIMEOUT.md`](docs/deployment/504-GATEWAY-TIMEOUT.md) |

## Livré récemment — setters / closers (2026-04)

| Lot | Contenu |
|-----|---------|
| Dashboard | Liens depuis les cartes stats membre (`MemberDashboard`) |
| Rôle dual | `setter_closer` (API admin, guards, espace membre / pool) |
| Remise en base | `POST /member/classement/{id}/release-to-base` (filtre NC) + modale |
| Attente closing | Pool `attente_closing`, `delegation_notes`, délégation + onglet nav |
| Scripts vente | Modèle `SalesScript`, API membre + admin CRUD, seed 18, `ScriptSelector` sur fiche, page admin `/scripts` |
| Fiabilité espace membre (2026-04) | Reconnexion SSE avec backoff après fin de flux + pause 401/403 ; shell (`MemberWorkspaceRoot`, `MemberMain`) sur `useAuthMe` uniquement ; sidebar découpée (`sidebar-nav-config`, `MemberClassementNav`, `AdminSidebarPanels`) ; suppression du hook WebSocket client inutilisé |
| Gates pages admin | `useAdminPageAccess` + `AdminPageGate` (chargement / erreur+réessayer / refus) — plus de `authApi.me()` unique sur Membres, Scripts, Équipe, détail équipe, classement admin ; catégories/tags + `MemberLeadDetail` sur `useAuthMe` |

## Charge & stabilité (dizaines d’utilisateurs simultanés, sessions longues)

| Mesure | Détail |
|--------|--------|
| SQLite (rollback / dev) | WAL / `busy_timeout` ; **`NullPool`** ; `pool_pre_ping` ; PRAGMA `cache_size` / `temp_store` / `mmap_size` |
| PostgreSQL (prod) | `pool_size=15`, `max_overflow=10`, `pool_timeout=30`, `pool_recycle=3600` — `backend/db/session.py` branche non-SQLite |
| API prod | **Postgres** : `uvicorn --workers N` possible si besoin (plus de contention fichier SQLite). SQLite : `--workers 1` |
| SSE | Files d’événements **bornées** (64 messages) par client — évite la croissance mémoire si un onglet ne consomme plus le flux |
| Front | Polling SWR **allégé** (dashboard membre, compteurs classement, liste leads, admin) ; **PageTopbar** sur `useAuthMe` au lieu d’un `authApi.me()` isolé ; `dedupingInterval` où utile ; session JWT renouvelée côté client (`/auth/refresh`) ; liste leads : pause polling pendant modales |

**Compteurs classement / base** : requête SQL optimisée `NOT EXISTS` (plus de double chargement massif d’IDs) — `db/repositories/lead_repo.py`.

## Base de données — PostgreSQL (prod)

| Ressource | Rôle |
|-----------|------|
| [`docs/database/README.md`](docs/database/README.md) | Index doc DB (URL, Alembic, rollback SQLite) |
| [`docs/database/BACKUP.md`](docs/database/BACKUP.md) | `pg_dump` (`backup_db.py`), export `.db` (`export_pg_to_sqlite.py`), restauration |
| [`docs/database/MIGRATION_POSTGRESQL_TODO.md`](docs/database/MIGRATION_POSTGRESQL_TODO.md) | Statut migration + dettes (`phone_eu_only`, etc.) |

**Scripts** : `python3 scripts/backup_db.py` ; `python3 scripts/export_pg_to_sqlite.py -o …` ; `BACKUP_DIR` optionnel ; `--list` pour lister les fichiers récents.

## Backlog UX (suite analyse Leads / tutoriels)

Liste détaillée et cases à cocher : **[UX_BACKLOG.md](UX_BACKLOG.md)** (pagination classement, breadcrumbs workspace, tooltips, infra Next, etc.).

## Backlog prochain (court)

1. Vérifier en conditions réelles les analyses sur plusieurs leads (données méta différentes).
2. Vérifications automatisées **locales** : `./scripts/run_verification_setters_closers.sh` — **dernière passe complète OK le 2026-04-06** (tsc, vitest, pytest intégration + charge lecture, smoke grep ; navigateur ouvert en parallèle, sans régression). À réexécuter après changements majeurs (pas de workflow GitHub obligatoire — `main` côté process).
3. Surveillance : charge et durée des connexions WebSocket si beaucoup d’utilisateurs simultanés.
4. Validation manuelle longue durée : onglet setter/closer ouvert (SSE `/api/member/events`, absence de rafale réseau après coupure proxy) — voir checklist vérification.

## Backlog backend (non urgent)

- **Découper** `backend/app/api/member_classement.py` en services / routers plus petits une fois la couverture de tests d’intégration jugée suffisante.
- **Filtre `phone_eu_only`** : hors SQLite, implémenter colonne ou SQL côté Postgres (voir `docs/database/MIGRATION_POSTGRESQL_TODO.md`).

## Remote

- Dépôt GitHub : `NexusOrgggg/LeadNexus` (voir `git remote -v`).

## Vérification setters / closers

- `./scripts/run_verification_setters_closers.sh` — `bunx tsc`, `bun run test` (Vitest), pytest API (`tests/integration/test_setters_closers_features.py`), smoke grep `MemberDashboard`.
- Charge API **lecture seule** (~100 users, rafale 400 GET) : `PYTHONPATH=. python -m pytest tests/integration/test_concurrent_load.py -v` — détail + Locust dans [`backend/tests/benchmark/README.md`](backend/tests/benchmark/README.md).
- `docs/verification/SETTERS_CLOSERS_CHECKLIST.md` — scénarios UI manuels.
- **Journal** : le **2026-04-06**, après `./start.sh`, `curl -sS -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8000/health` → **200** ; script de vérification tout vert ; **navigateur** sur l’app **en même temps** que le script — aucun problème signalé.

## Docs récentes

- [`NAVIGATION.md`](NAVIGATION.md) — carte des documents racine + liens migration / backup.
- [`docs/database/`](docs/database/README.md) — PostgreSQL prod, backup, rollback SQLite, scripts.
- [`docs/deployment/504-GATEWAY-TIMEOUT.md`](docs/deployment/504-GATEWAY-TIMEOUT.md) — 504 Nginx ; **dev** : `curl /health` bloqué (reload uvicorn + SSE).
- [`docs/deployment/websocket-sync-nginx.md`](docs/deployment/websocket-sync-nginx.md) — WebSocket, sync, Nginx.
- [`docs/member/ROLES_ET_FEATURES_COMPLET.md`](docs/member/ROLES_ET_FEATURES_COMPLET.md) — rôles, modules, fichiers.
- [`deploy/nginx-leadnexus.example.conf`](deploy/nginx-leadnexus.example.conf) — exemple reverse proxy HTTPS.

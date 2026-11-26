# LeadNexus (LeadsQG) — Projet

## Vision

Application **LeadsQG** : tableau de bord pour scraper, qualifier, analyser (dont IA) et contacter des leads B2B, avec pipeline automatisé et envoi email (ProtonMail).  
Inclut un **espace membre** (setters / closers) : classement perso (Non contacté / Contactée / Prometteur), pool Prometteur partagé pour les closers, base centrale avec filtres pipeline (`nc` → `rdv`, `kol` désqualifié).

## Périmètre MVP

- Backend FastAPI + **PostgreSQL** (SQLAlchemy 2, asyncpg, pool — voir `STATE.md`). **SQLite** toujours utilisable en rollback / dev : `docs/database/`.
- Frontend Next.js avec **Bun** (port public **26000** en dev), proxy `/api` → backend.
- Scraping Playwright, scoring / tags / catégories.
- Agent IA (Groq) : synthèse + problèmes + brouillon d’email de prospection.
- Auth JWT (durée courte côté serveur, **renouvellement** via `POST /auth/refresh` tant que l’utilisateur reste actif — voir `CONTEXTE.md`), campagnes email.
- Rôles collaborateur (setter, closer, membre historique) : API `member/classement`, dashboard membre, agenda RDV.
- **Synchronisation** : revalidation SWR après actions, polling léger, bump `localStorage` inter-onglets, **WebSocket `/ws/member`** pour aligner les navigateurs entre postes après mutations (voir `docs/deployment/websocket-sync-nginx.md`).

## Hors périmètre (pour l’instant)

- Secrets de production dans le dépôt (jamais commités) ; modèles d’env : `frontend/.env.production`, `backend/.env.example`.
- CI/CD : à ajouter si besoin (voir `STATE.md`).

## Références

| Besoin | Document |
|--------|----------|
| **S’orienter** dans les docs racine + DB | [`NAVIGATION.md`](NAVIGATION.md) |
| Setup, commandes, structure | [`README.md`](README.md) |
| Jalons, backlog, ce qui est livré | [`STATE.md`](STATE.md) |
| Stack, réseau, décisions techniques | [`CONTEXTE.md`](CONTEXTE.md) |
| Espace membre | `docs/member/ESPACE_MEMBRE.md` ; rôles & features : `docs/member/ROLES_ET_FEATURES_COMPLET.md` |
| WebSocket & Nginx | `docs/deployment/websocket-sync-nginx.md` |
| Plan historique MVP | `docs/plan-mvp.md` |
| PostgreSQL prod, backup, migration (statut) | `docs/database/README.md`, `docs/database/BACKUP.md`, `docs/database/MIGRATION_POSTGRESQL_TODO.md` |

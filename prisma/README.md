# Pas de schéma Prisma dans ce dépôt

Le backend **LeadNexus** (`backend/`) est en **Python** (FastAPI + SQLAlchemy). Il n’y a **pas** de `schema.prisma` ici.

Le CRM **CrmNexus** (application Next.js distincte) contient le schéma Prisma :

- chemin typique : `CrmNexus/backend/prisma/schema.prisma`
- migrations : `npx prisma migrate deploy` depuis le dossier **`CrmNexus/backend`** (après `npm install` ou équivalent dans ce dépôt), **pas** depuis `LeadNexus/backend`.
- Le **frontend LeadNexus** utilise **[Bun](https://bun.sh)** (`bun install`, `bun run …`, lockfile `frontend/bun.lock`) — voir `README.md` à la racine.

Voir aussi `docs/LEADNEXUS-CRM-INTEGRATION.md` § base de données CRM.

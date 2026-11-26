# Espace membre LeadNexus

Documentation de la partie **utilisateur `role: "member"`** : navigation, pages, API backend, données et règles métier.  
**Stack actuelle** : frontend Next.js (App Router), backend **FastAPI** + **SQLite** (SQLAlchemy), auth **JWT** — pas Supabase dans ce dépôt.

**Base de données** : sauvegardes à la demande et migration **PostgreSQL** full local — [`docs/database/README.md`](../database/README.md).

**Référence exhaustive (admin, setter, closer, fichiers, modules)** : [`ROLES_ET_FEATURES_COMPLET.md`](ROLES_ET_FEATURES_COMPLET.md).

---

## 1. Rôle et périmètre

| Concept | Détail |
|--------|--------|
| Rôle | `member` (vs `admin`) sur le modèle `User` |
| Accès | Sous-ensemble d’URL ; les routes admin (`/leads`, `/pipeline`, `/members`, etc.) **redirigent** vers `/` si un membre y accède |
| Données perso | Tâches Kanban par `user_id`, classement de leads **par utilisateur**, performances prometteur par utilisateur |

Les comptes **admin** voient le dashboard pipeline + leads globaux ; les **membres** voient un dashboard dédié et l’espace leads membre.

---

## 2. Routes autorisées (`MemberRouteGuard`)

Fichier : `frontend/components/layout/MemberRouteGuard.tsx`

Un utilisateur dont `role !== "admin"` ne peut charger que :

| Chemin | Description |
|--------|-------------|
| `/` | Tableau de bord (vue membre) |
| `/tasks`, `/tasks/*` | Kanban personnel |
| `/member/leads`, `/member/leads/*` | Liste base + classement |
| `/settings`, `/settings/*` | Paramètres compte |

Toute autre route (ex. `/leads`, `/pipeline`) → **redirection** vers `/`.  
Le garde s’appuie sur `localStorage` puis `GET /auth/me` pour le rôle effectif.

Intégration : `frontend/components/layout/AuthLayout.tsx` enveloppe l’app authentifiée avec `MemberRouteGuard` + `MemberOnboarding`.

---

## 3. Navigation (sidebar)

Fichier : `frontend/components/layout/Sidebar.tsx`

### Liens principaux (membre)

Constante `NAV_MEMBER` :

- **Dashboard** → `/`
- **Tâches** → `/tasks`
- **Leads** → `/member/leads` (sans query : liste **base centrale**)

Le lien **Leads** est actif **uniquement** si l’URL n’a **pas** de paramètre `filtre` de classement (voir état actif dans le composant).

### Bloc « Leads Classement »

Section **hors** du `<nav>` principal (séparation sémantique / UX), avec liens :

- `/member/leads?filtre=non_contacte`
- `/member/leads?filtre=contactee`
- `/member/leads?filtre=prometteur`

Libellés : `MEMBER_LEADS_FILTERS` (hint « Votre classement (compte) »).

---

## 4. Tableau de bord (`/`)

Fichiers : `frontend/app/page.tsx`, `frontend/components/dashboard/MemberDashboard.tsx`

- Si **admin** : `AdminDashboard` (stats globales, pipeline, derniers leads).
- Si **membre** : `MemberDashboard` :
  - **Tâches** : compteurs par colonne Kanban (`todo` / `doing` / `done`) via API.
  - **Prometteurs** : effectif courant (COUNT SQL), marquages sur fenêtre 60 min, cumul `total_marks_prometteur`, débit `marks_per_hour`.
  - Rafraîchissement SWR ~10 s.

Données : `GET /member/dashboard` (`memberDashboardApi.get()` dans `frontend/lib/api.ts`).

---

## 5. Page Leads membre (`/member/leads`)

Fichier : `frontend/app/member/leads/page.tsx`

### Deux modes selon l’URL

| URL | Vue | Source données |
|-----|-----|----------------|
| `/member/leads` (sans `filtre` valide) | Liste **API leads** (base centrale), pagination | `GET /leads?...&exclude_in_my_classement=true` |
| `/member/leads?filtre=non_contacte\|contactee\|prometteur` | Tableau **classement personnel** | `GET /member/classement?filtre=...&page=&size=` (réponse paginée, voir § API) |

Composant racine : `MemberLeadsTableContent` bascule entre `MemberApiListView` et `MemberClassementView` selon `VALID_FILTRES`.

### Liste base (sans filtre)

- Les leads **déjà classés** (présents dans le classement avec `source_lead_id`) sont **exclus** de la liste via le backend pour éviter les doublons visuels.
- Un **bandeau d’aide** (fermable, mémorisé en `localStorage`) rappelle ce comportement au-dessus des badges de filtre — constante `BASE_CENTRALE_EXCLUDE_HELP` dans `member-pipeline-config.ts`.
- Actions typiques : infos complémentaires, **Classer** (création / mise à jour classement via `memberClassementApi.create`).

### Vue classement (avec `filtre`)

- Lignes = fiches `MemberLeadClassification` (non supprimées).
- Actions : déplacement de colonne, édition, ajout manuel selon l’UI.

### Filtres métier (classement)

Constantes partagées : `frontend/lib/member-leads-local.ts` — `VALID_FILTRES`, `FILTRE_LABELS` :

- `non_contacte` — Non contacté  
- `contactee` — Contactée  
- `prometteur` — Prometteur  

---

## 6. Tâches (`/tasks`)

Même page Kanban pour admin et membre ; les tâches sont **scopées utilisateur** côté API (`GET /tasks` avec JWT).

Colonnes : `todo` (« À faire »), `doing` (« En cours »), `done` (« Terminées »).

---

## 7. Onboarding membre

Fichier : `frontend/components/onboarding/MemberOnboarding.tsx`

- Ouvert si `role === "member"` et `onboarding_completed === false`.
- Étapes guidées + option « tâche d’exemple » via `tasksApi.create`.
- Fin : `PATCH /auth/me` avec `onboarding_completed: true`.

---

## 8. API backend (membre)

Préfixe API : selon config frontend, en général `/api` proxy vers FastAPI.

### Authentification

Endpoints membre utilisent `Depends(get_current_user)` — **JWT Bearer** obligatoire.

### `GET /member/dashboard`

Router : `backend/app/api/member_dashboard.py`

Retourne notamment :

- `tasks` : compteurs par colonne pour l’utilisateur connecté.
- `productivity` : `marks_last_hour`, `marks_per_hour` (fenêtre 60 min).
- `prometteur_active_count` : **COUNT** des fiches `filtre=prometteur` actives.
- `performance.total_marks_prometteur` : cumul des marquages prometteur (+1 à chaque entrée en prometteur).

### `GET|POST|PATCH|DELETE /member/classement`

Router : `backend/app/api/member_classement.py`

- **`GET` (liste)** : réponse **`{ items, total, page, pages }`** — pagination query `page` (≥ 1, défaut 1) et `size` (1–200, défaut 50). La déduplication par `source_lead_id` est faite côté serveur sur la liste complète, puis **slice** sur la page demandée.
- Filtres valides : `non_contacte`, `contactee`, `prometteur`.
- Création / mise à jour : champs entreprise, URL, téléphone, secteur, **notes obligatoires** (règles métier dans le handler).
- Suppression : **soft delete** (`deleted_at`) ; **pas** d’événement productivité dédié à la suppression (l’effectif prometteur repose sur le COUNT).

### Productivité / marquages prometteur

Service : `backend/services/member_productivity_service.py`

- **`record_prometteur_mark_if_entered`** : incrémente le cumul et enregistre un événement **`entered`** uniquement lorsqu’un lead **passe en** prometteur (pas à la sortie ni à la suppression).
- Tables : `user_performance`, `prometteur_productivity_events` (voir `backend/db/models/user_performance.py`).

### Liste leads avec exclusion classement

`GET /leads` : paramètre `exclude_in_my_classement=true` (auth requis) — exclut les IDs de leads base déjà liés à une fiche de classement active pour l’utilisateur.  
Implémentation : `backend/app/api/leads.py` + `get_member_classified_source_lead_ids` dans `backend/db/repositories/lead_repo.py`.

---

## 9. Modèles de données liés

| Table / modèle | Rôle |
|----------------|------|
| `MemberLeadClassification` | Fiche classement par utilisateur ; `filtre`, `source_lead_id` optionnel, `deleted_at` pour soft delete |
| `MemberClassementActivityLog` | Journal admin (supervision) |
| `UserPerformance` | Cumul `lifetime_prometteur_enters` (exposé API comme `total_marks_prometteur`) |
| `PrometteurProductivityEvent` | Événements `entered` pour débit / historique |
| `Task` | Tâches Kanban (`user_id`, `column` todo/doing/done) |

---

## 10. Migration ancien stockage local

Fichier : `frontend/lib/member-leads-local.ts`

Ancien préfixe localStorage : `leadsqg_member_local_leads_v1_{userId}`.  
Utilisé uniquement pour **migration one-shot** ou nettoyage ; le stockage canonique est **serveur** (`member_classement`).

---

## 11. Fichiers clés (référence rapide)

| Zone | Fichiers |
|------|----------|
| Garde routes | `frontend/components/layout/MemberRouteGuard.tsx`, `AuthLayout.tsx` |
| Sidebar membre | `frontend/components/layout/Sidebar.tsx` |
| Dashboard membre | `frontend/components/dashboard/MemberDashboard.tsx`, `frontend/app/page.tsx` |
| Leads membre | `frontend/app/member/leads/page.tsx` |
| Types / clients API | `frontend/lib/api.ts`, `frontend/lib/member-leads-local.ts`, `frontend/lib/user-role.ts` |
| Onboarding | `frontend/components/onboarding/MemberOnboarding.tsx` |
| Topbar titres | `frontend/components/layout/PageTopbar.tsx` |
| API dashboard | `backend/app/api/member_dashboard.py` |
| API classement | `backend/app/api/member_classement.py` |
| Service productivité | `backend/services/member_productivity_service.py` |
| Modèles | `backend/db/models/member_classement.py`, `backend/db/models/user_performance.py` |

---

## 12. WebSocket, synchronisation et Nginx

Pour le temps réel entre postes (revalidation des listes / compteurs après une action d’un autre collaborateur), la connexion **`/ws/member`** et la configuration reverse proxy sont décrites ici :

**[WebSocket, sync espace membre & Nginx](../deployment/websocket-sync-nginx.md)**

---

## 13. Écart avec d’autres specs produit

Certaines documentations externes peuvent décrire un pipeline `nc/ct/pm/rdv/kol` ou Supabase : **ce dépôt** utilise le classement membre à trois valeurs (`non_contacte`, `contactee`, `prometteur`) et les statuts **pipeline / leads** côté admin comme défini dans `backend` et la page `/leads` admin.

---

*Document généré pour la codebase LeadNexus — à tenir à jour lors des évolutions de l’espace membre.*

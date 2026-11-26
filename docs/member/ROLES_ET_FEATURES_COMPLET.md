# Rôles, permissions et fonctionnalités (référence complète)

Documentation de **toutes** les fonctionnalités liées aux rôles **admin**, **setter**, **closer** et **member** (legacy), avec modules backend, fichiers frontend et flux métier.  
Pour le parcours utilisateur général de l’espace membre, voir aussi [`ESPACE_MEMBRE.md`](ESPACE_MEMBRE.md). Pour le temps réel et Nginx : [`../deployment/websocket-sync-nginx.md`](../deployment/websocket-sync-nginx.md).

---

## 1. Modèle de rôles (résumé)

| Rôle | Stockage | Qui c’est |
|------|------------|-----------|
| `admin` | `users.role` | Accès complet app « gestion » : leads globaux, pipeline, campagnes, membres, classement membres (lecture), agent IA, etc. |
| `setter` | idem | Collaborateur : même logique **base + classement** que `member`, rôle explicite. |
| `closer` | idem | Collaborateur : **pas** de création de fiches depuis la base ; accès **Prometteur** (pool partagé) + **claim/release** ; base centrale en filtre statut uniquement. |
| `member` | idem | **Legacy** : traité comme **setter** côté accès (base + classement perso à trois filtres). |

Constantes et helpers Python : [`backend/app/auth_deps.py`](../../backend/app/auth_deps.py).

- `WORKSPACE_ROLES` = `{ member, setter, closer }` — utilisé pour WebSocket `/ws/member` (`is_workspace_non_admin`).
- `is_setter_role` : `member` **ou** `setter`.
- `is_closer_role` : uniquement `closer`.
- `require_admin` : routes réservées admin.

Types TypeScript : `UserRole` dans [`frontend/lib/api.ts`](../../frontend/lib/api.ts) ; helpers [`frontend/lib/user-role.ts`](../../frontend/lib/user-role.ts) (`isAdminRole`, `isWorkspaceMemberRole`, `isCloserRole`).

---

## 2. Données persistées (schéma métier)

| Élément | Fichier modèle | Rôle |
|---------|----------------|------|
| Utilisateur + `role` | [`backend/db/models/user.py`](../../backend/db/models/user.py) | `role` string ; relations `member_classifications`, `closer_assigned_classifications`, `performance`. |
| Fiche classement | [`backend/db/models/member_classement.py`](../../backend/db/models/member_classement.py) | `MemberLeadClassification` : `user_id` (setter propriétaire), `source_lead_id`, `filtre` (`non_contacte` / `contactee` / `prometteur`), `assigned_closer_id` (pool / réservation closer). |
| Journal activité | même fichier | `MemberClassementActivityLog` — supervision admin. |
| Perf prometteur | [`backend/db/models/user_performance.py`](../../backend/db/models/user_performance.py) | Cumuls par utilisateur. |
| Leads base | [`backend/db/models/lead.py`](../../backend/db/models/lead.py) | Statuts pipeline `nc`, `ct`, `pm`, `rdv`, `kol` (+ legacy normalisés côté API). |

---

## 3. Backend — modules et responsabilités

### 3.1 Authentification et utilisateurs

| Fichier | Contenu |
|---------|---------|
| [`backend/app/api/auth.py`](../../backend/app/api/auth.py) | Login, register, `me`, upload avatar. |
| [`backend/app/auth.py`](../../backend/app/auth.py) | JWT create/decode. |

### 3.2 Admin (HTTP)

Préfixe **`/admin`** — dépendances `require_admin` sauf indication.

| Fichier | Préfixe / routes notables | Features |
|---------|---------------------------|----------|
| [`backend/app/api/admin.py`](../../backend/app/api/admin.py) | `/admin/*` | Reset DB (selon env), init catégories/tags, auto-tag, **liste utilisateurs** `GET /admin/users`, **création** `POST /admin/users` (rôle `member` \| `admin` \| `setter` \| `closer`), **PATCH** `/admin/users/{id}/role`, autres outils maintenance. |
| [`backend/app/api/admin_member_classement.py`](../../backend/app/api/admin_member_classement.py) | `/admin/member-classement` | **Lecture** paginée : classifications (`/classifications`), journal (`/activity`) — filtres par user, filtre, etc. |

### 3.3 Espace collaborateur (setter / closer / member)

Préfixe **`/member`** (souvent).

| Fichier | Routes | Features |
|---------|--------|----------|
| [`backend/app/api/member_classement.py`](../../backend/app/api/member_classement.py) | `/member/classement` | **GET** liste **paginée** (`page`, `size` → `{ items, total, page, pages }` ; dédup puis slice) — setter : par user + filtres ; closer : **uniquement prometteur** + pool / assigné à soi ; **GET** `/counts` (filtres perso + **rdv/kol** base avec `exclude` global), **POST** création (closers **interdits**), **PATCH** mise à jour (closer : champs limités ; setter : changement de colonne + reset `assigned_closer_id` si sortie de prometteur), **POST** `claim-closer` / `release-closer` (atomique), **DELETE** soft (closers interdits). Broadcast WebSocket après mutation. |
| [`backend/app/api/member_dashboard.py`](../../backend/app/api/member_dashboard.py) | `/member/dashboard` | Stats tâches, productivité prometteur (fenêtre glissante), **count prometteur** (setter vs closer selon rôle). |
| [`backend/app/api/member_agenda.py`](../../backend/app/api/member_agenda.py) | `/member/appointments` | Liste RDV de l’utilisateur sur plage de dates. |

### 3.4 Leads (base centrale)

| Fichier | Features liées aux rôles |
|---------|---------------------------|
| [`backend/app/api/leads.py`](../../backend/app/api/leads.py) | `GET /leads` : query `exclude_in_my_classement` (JWT) exclut les `source_lead_id` déjà classés **globalement** ; mutations **PATCH** lead, RDV, tags → `broadcast_member_workspace`. |
| [`backend/db/repositories/lead_repo.py`](../../backend/db/repositories/lead_repo.py) | `get_all_active_classified_source_lead_ids`, filtres statut avec **legacy** (`rejected` → kol, etc.), `count_leads`. |

### 3.5 Tâches Kanban

| Fichier | Features |
|---------|----------|
| [`backend/app/api/tasks.py`](../../backend/app/api/tasks.py) | CRUD filtré par `user_id` du JWT — **tous rôles** connectés, pas de distinction setter/closer. |

### 3.6 WebSocket

| Fichier | Routes |
|---------|--------|
| [`backend/app/api/websocket.py`](../../backend/app/api/websocket.py) | `/ws/member` : JWT en query, rôle workspace uniquement ; `/ws/logs`, `/ws/pipeline` : bus logs/pipeline. |

### 3.7 Services métier

| Fichier | Usage |
|---------|--------|
| [`backend/services/member_productivity_service.py`](../../backend/services/member_productivity_service.py) | Marquages prometteur, compteurs dashboard. |
| [`backend/services/member_workspace_broadcast.py`](../../backend/services/member_workspace_broadcast.py) | `broadcast_member_workspace(reason)` après mutations. |
| [`backend/services/lead_pipeline.py`](../../backend/services/lead_pipeline.py) | Transitions statut, `normalize_pipeline_status`, `legacy_raw_statuses_for_canonical`. |

### 3.8 Enregistrement des routers

[`backend/app/main.py`](../../backend/app/main.py) : ordre d’inclusion des routers `admin`, `member_*`, `member_classement`, `admin_member_classement`, `auth`, `leads`, `ws`, etc.

---

## 4. Frontend — navigation, garde-fous, pages

### 4.1 Layout et garde d’accès

| Fichier | Rôle |
|---------|------|
| [`frontend/components/layout/AuthLayout.tsx`](../../frontend/components/layout/AuthLayout.tsx) | Shell connecté : `MemberRouteGuard`, `MemberWorkspaceRoot` (thème + **useMemberWorkspaceWebSocket**), `Sidebar`, `PageTopbar`, `MemberMain`. |
| [`frontend/components/layout/MemberRouteGuard.tsx`](../../frontend/components/layout/MemberRouteGuard.tsx) | **Admin** : redirection hors `/member/*` vers équivalent admin (`/leads`, etc.). **Non-admin** : accès limité à `/`, `/tasks`, `/member/leads`, `/member/agenda`, `/settings`. Vérif serveur via `authApi.me()`. |
| [`frontend/components/layout/MemberWorkspaceRoot.tsx`](../../frontend/components/layout/MemberWorkspaceRoot.tsx) | Fond espace membre ; WebSocket si `isWorkspaceMemberRole`. |
| [`frontend/components/layout/MemberMain.tsx`](../../frontend/components/layout/MemberMain.tsx) | Conteneur scroll du contenu principal. |

### 4.2 Barre latérale et topbar

| Fichier | Features par rôle |
|---------|-------------------|
| [`frontend/components/layout/Sidebar.tsx`](../../frontend/components/layout/Sidebar.tsx) | **Admin** : nav complète (dashboard, tâches, acquisition, leads admin, campagnes, tags, catégories, agent IA, filtres statut, catégories…). **Workspace** : dashboard, leads membre, agenda, tâches ; bloc **« Leads classement »** avec compteurs (NC / CT / PM selon setter ; closer : PM + RDV + KOL) ; liens `?filtre=` et `?status=rdv` \| `kol`. |
| [`frontend/components/layout/PageTopbar.tsx`](../../frontend/components/layout/PageTopbar.tsx) | Titres / sous-titres : mode membre (`isWorkspaceMemberRole`) vs admin ; meta routes `/members`, `/member/leads`, etc. |

### 4.3 Pages admin-only

| Route | Fichier | Features |
|-------|---------|----------|
| `/members` | [`frontend/app/members/page.tsx`](../../frontend/app/members/page.tsx) | Liste comptes (`adminApi.listUsers`), **création** utilisateur avec choix de rôle (member / setter / closer / admin), **changement de rôle** (`adminApi.setUserRole`). Accès refusé si `me.role !== "admin"`. |
| `/members/classement` | [`frontend/app/members/classement/page.tsx`](../../frontend/app/members/classement/page.tsx) | Lecture **classifications** et **journal d’activité** (`adminMemberClassementApi`). |

Autres routes admin (même shell Sidebar admin) : `/leads`, `/leads/new`, `/leads/[id]`, `/pipeline`, `/campaigns`, `/tags`, `/categories`, `/ai-agent`, `/settings` — pas de fichier listé ici exhaustivement ; elles utilisent les API du même préfixe que le backend.

### 4.4 Pages espace membre (setter / closer / member)

| Route | Fichier | Features |
|-------|---------|----------|
| `/` (dashboard membre) | [`frontend/components/dashboard/MemberDashboard.tsx`](../../frontend/components/dashboard/MemberDashboard.tsx) | Tâches, productivité, prometteur, priorités (`memberDashboardApi`, `memberClassementApi`, `useMemberClassementCounts`). |
| `/member/leads` | [`frontend/app/member/leads/page.tsx`](../../frontend/app/member/leads/page.tsx) | **Base** : `leadsApi.list` + `exclude_in_my_classement` + `status` optionnel (`nc`…`kol`). **Closer** : pas de modal « classer depuis la base » ; promesse d’intro pool PM ; **claim/release** sur fiches PM. **Setter** : onglets classement + création fiches. |
| `/member/leads/[id]` | [`frontend/app/member/leads/[id]/page.tsx`](../../frontend/app/member/leads/[id]/page.tsx) | Détail lead membre (fiche base + actions). |
| `/member/agenda` | [`frontend/app/member/agenda/page.tsx`](../../frontend/app/member/agenda/page.tsx) | Agenda RDV (`memberAgendaApi`). |
| `/tasks` | [`frontend/app/tasks/page.tsx`](../../frontend/app/tasks/page.tsx) | Kanban (`tasksApi`) — tous rôles non-admin autorisés par la garde. |
| `/settings` | [`frontend/app/settings/page.tsx`](../../frontend/app/settings/page.tsx) | Profil (commun). |

### 4.5 Composants métier membre

| Fichier | Rôle |
|---------|------|
| [`frontend/components/member/MemberLeadDetail.tsx`](../../frontend/components/member/MemberLeadDetail.tsx) | Détail / statut pipeline dans le contexte membre. |
| [`frontend/components/member/MemberLeadsNav.tsx`](../../frontend/components/member/MemberLeadsNav.tsx) | Onglets filtre classement ; détecte closer pour libellés. |
| [`frontend/components/member/template-ui.tsx`](../../frontend/components/member/template-ui.tsx) | Primitives UI thème membre. |
| [`frontend/components/onboarding/MemberOnboarding.tsx`](../../frontend/components/onboarding/MemberOnboarding.tsx) | Onboarding modal (champ `onboarding_completed`). |

### 4.6 Libs et hooks (client API)

| Fichier | Contenu |
|---------|---------|
| [`frontend/lib/api.ts`](../../frontend/lib/api.ts) | `memberClassementApi`, `memberDashboardApi`, `memberAgendaApi`, `adminApi`, `adminMemberClassementApi`, `leadsApi`, `tasksApi`, types `MemberClassementRow`, `UserRole`, etc. |
| [`frontend/lib/member-pipeline-config.ts`](../../frontend/lib/member-pipeline-config.ts) | Libellés / couleurs statuts `nc`…`kol`. |
| [`frontend/lib/member-leads-local.ts`](../../frontend/lib/member-leads-local.ts) | Migration / stockage local legacy classement. |
| [`frontend/lib/member-workspace-revalidate.ts`](../../frontend/lib/member-workspace-revalidate.ts) | Revalidation SWR + `localStorage` + event ; `applyRemoteMemberWorkspaceSync` pour WS. |
| [`frontend/hooks/useMemberClassementCounts.ts`](../../frontend/hooks/useMemberClassementCounts.ts) | SWR `member-classement-counts` + écoute `storage`. |
| [`frontend/hooks/useMemberWorkspaceWebSocket.ts`](../../frontend/hooks/useMemberWorkspaceWebSocket.ts) | Connexion `wss://…/ws/member`. |

---

## 5. Synchronisation entre collaborateurs (résumé)

| Mécanisme | Fichiers |
|-----------|----------|
| Revalidation après action locale | `revalidateMemberWorkspace` dans pages/composants qui mutent. |
| Inter-onglets | `MEMBER_WORKSPACE_BUMP_KEY` + `onMemberWorkspaceStorageEvent`. |
| Inter-postes | WebSocket `member_workspace` → `applyRemoteMemberWorkspaceSync` ; détail [`../deployment/websocket-sync-nginx.md`](../deployment/websocket-sync-nginx.md). |

Émissions backend : `member_classement` (toutes mutations), `leads` (PATCH lead, RDV, tags) — voir appels à `broadcast_member_workspace` dans [`backend/app/api/member_classement.py`](../../backend/app/api/member_classement.py) et [`backend/app/api/leads.py`](../../backend/app/api/leads.py).

---

## 6. Schéma d’accès aux routes (vue globale)

```mermaid
flowchart LR
  subgraph admin_role [role admin]
    A1["/leads /pipeline /campaigns ..."]
    A2["/members /members/classement"]
  end
  subgraph workspace [member setter closer]
    W1["/ /tasks /settings"]
    W2["/member/leads /member/agenda"]
  end
  admin_role --> A1
  admin_role --> A2
  workspace --> W1
  workspace --> W2
```

Les **admin** sont **redirigés** hors de `/member/*` vers les routes équivalentes admin (`MemberRouteGuard`).

---

## 7. Index rapide des fichiers clés

| Domaine | Chemins |
|---------|---------|
| Rôles serveur | `backend/app/auth_deps.py`, `backend/app/api/admin.py` (`/users`, `/users/{id}/role`) |
| Classement API | `backend/app/api/member_classement.py` |
| Dashboard / agenda | `backend/app/api/member_dashboard.py`, `backend/app/api/member_agenda.py` |
| Supervision classement | `backend/app/api/admin_member_classement.py` |
| Modèles | `backend/db/models/user.py`, `backend/db/models/member_classement.py`, `backend/db/models/user_performance.py` |
| Garde routes | `frontend/components/layout/MemberRouteGuard.tsx` |
| UI membre principale | `frontend/app/member/leads/page.tsx`, `frontend/components/layout/Sidebar.tsx` |
| Admin utilisateurs | `frontend/app/members/page.tsx` |

---

*Document à maintenir lors de l’ajout de routes, de permissions ou de nouveaux rôles.*
</think>


<｜tool▁calls▁begin｜><｜tool▁call▁begin｜>
Glob
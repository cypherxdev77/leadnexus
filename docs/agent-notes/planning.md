# Notes de planification

Ce fichier complète `STATE.md` à la racine du dépôt.

- **Backlog court** et jalons : privilégier `STATE.md`.
- **Vision / périmètre** : `PROJECT.md`.
- **Décisions techniques** : `CONTEXTE.md`.

Mettre à jour ce fichier pour des plans de sprint détaillés ou des ateliers ; sinon garder l’essentiel dans `STATE.md`.

---

## 2026-04-01 — Espace collaborateur (setters / closers) : audit doc vs code & backlog features

### Alignement documentation ↔ implémentation

| Domaine | Doc principale | Code / fichiers | Verdict |
|--------|----------------|-----------------|--------|
| Classement perso (NC / colonnes) | `ROLES_ET_FEATURES_COMPLET.md`, `ESPACE_MEMBRE.md` | `member_classement.py`, `MemberLeadsNav`, filtres sidebar | OK — **écart mineur** : libellés filtres (`contactee` vs `recontacter` dans `Sidebar` / `member-leads-local`) : harmoniser la doc. |
| Pool PM + claim / release closer | ROLES §3.3 | `claim-closer` / `release-closer`, `MemberLeadsPage` | OK |
| Workflow envoi CRM (statuts, demande closer) | Partiel (pas de section dédiée dans ROLES) | `crm_export_*` sur `MemberLeadClassification`, `request_crm_export`, dashboard `crm_export`, UI `MemberDashboard` + `member/leads` | **Doc en retard** : détail dans `docs/LEADNEXUS-API-BRANCHEMENT.md` / intégration ; **à indexer** depuis ROLES. |
| Dashboard monétaire (CA factures payées CrmNexus) | `docs/LEADNEXUS-DASHBOARD-MONETAIRE.md` | `MemberDashboard`, proxy `frontend/app/api/crm-integration/paid-invoice-revenue/route.ts`, `crm-paid-revenue.ts` | OK côté code ; **ROLES** ne liste pas encore ce bloc. |
| Tâches Kanban | ROLES + ESPACE | `tasks.py`, `/tasks` | OK (pas de distinction setter/closer — voulue ou non). |
| Agenda RDV | ROLES §3.3 ; **ESPACE §2** ne liste pas `/member/agenda` | `member_agenda.py`, `member/agenda/page.tsx` | **ESPACE_MEMBRE** : compléter le tableau des routes. |
| WebSocket / SSE sync workspace | PROJECT, CONTEXTE, `websocket-sync-nginx.md` | `broadcast_member_workspace`, `useMemberWorkspaceSSE` | OK |
| Présence sur fiche base (qui regarde) | Non documenté dans ROLES | `setter_lead_presence`, SSE/WS `setter_lead_presence`, `useSetterLeadPresence` | **Doc manquante** dans la référence rôles. |

**Synthèse alignement doc : 🟡** — fonctionnalités avancées (CRM, CA, présence) existent en code + docs satellites ; la **référence unique** `ROLES_ET_FEATURES_COMPLET.md` / `ESPACE_MEMBRE.md` doit être complétée pour éviter les silos.

### Features proposées (nouvelles ou renforcées)

1. **Index doc CRM + CA dans ROLES / ESPACE** — Valeur : une seule entrée pour onboarding équipe. Effort **S**. Fichiers : `docs/member/*.md` uniquement.

2. **Notifications in-app (claim/release, changement statut CRM, RDV J+1)** — Valeur : moins de surprises entre setters/closers. Effort **M**. Backend : nouveau petit module notifications + table ou réutilisation `MemberClassementActivityLog` ; `member_workspace_broadcast` ou canal dédié ; front : cloche + liste. `backend/app/api/`, `frontend/components/layout/`, hook dédié.

3. **Agenda : rappels / export `.ics` / vue semaine** — Valeur : closers suivent RDV sans quitter l’outil. Effort **M**. `member_agenda.py`, modèle si besoin `appointments`, `frontend/app/member/agenda/`.

4. **Tâches liées à une fiche classement (setter/closer)** — Valeur : traçabilité « appeler X après claim ». Effort **M–L**. `tasks` + FK optionnelle vers `member_lead_classifications.id`, UI `tasks/page`, API `tasks.py`.

5. **File pool PM : tri par ancienneté + indicateur SLA (couleur)** — Valeur : équité et urgence sans changer le modèle métier. Effort **S–M**. `member/leads/page.tsx`, éventuellement champ `updated_at` déjà là ; règles dans `member-pool-age.ts` (déjà partiellement utilisé sur dashboard).

6. **Historique visible sur fiche (timeline self-service closer/setter)** — Valeur : comprendre qui a fait quoi avant envoi CRM. Effort **M**. Réutiliser `MemberClassementActivityLog` filtré par `classification_id` + route membre sécurisée ; `MemberLeadDetail` ou panneau dans `member/leads`.

7. **Dashboard CA : comparaison multi-mois / tendance** — Valeur : pilotage commercial. Effort **L**. Dépend **API CRM** (`paid-invoice-revenue` étendu ou appels multiples) ; `MemberDashboard`, `crm-integration` routes.

8. **Robustesse matching email CRM (alias, normalisation)** + message UX si mismatch — Valeur : moins de « 0 € » inexpliqués. Effort **S–M**. `crm-paid-revenue.ts`, doc admin, éventuellement mapping user→email secondaire en DB.

9. **Export CSV / rapport période (classement + conversions)** — Valeur : paie / management light. Effort **M**. `member_classement` export endpoint + bouton `member/leads` ou dashboard.

10. **Commentaires / notes structurées sur fiche (thread interne)** — Valeur : coordination setter↔closer sans quitter la fiche. Effort **L**. Nouvelle table + API + UI.

### Ordre recommandé

**Phase 1 (quick wins)**  
- (1) Mise à jour docs croisées.  
- (5) Tri / SLA visuel pool PM.  
- (8) UX + doc matching email CRM.

**Phase 2 (plus large)**  
- (2) Notifications in-app.  
- (3) Agenda enrichi.  
- (6) Timeline activité sur fiche.  
- (4) Tâches liées fiche.  
- (9) Export CSV.

**Phase 3 (stratégique / dépendances externes)**  
- (7) CA multi-mois (contrat API CrmNexus).  
- (10) Commentaires thread.

### Risques & dépendances

- **CRM** : CA et workflows supposent CrmNexus joignable, clés `CRM_*` / `INTEGRATION_*`, factures liées à des deals, emails alignés.
- **WebSocket / Nginx** : toute feature temps réel supplémentaire doit réutiliser les patterns existants (`docs/deployment/websocket-sync-nginx.md`).
- **SQLite / perf** : agrégations lourdes (rapports, historiques) → indexer ou limiter fenêtres temporelles.

---

## 2026-04-01 — Plan features setters/closers (livré)

Référence : plan interne « LeadNexus Setters/Closers Features » (sans modifier le fichier plan).

| ID | Spécification | Fichiers / API principaux |
|----|----------------|---------------------------|
| F5 | Cartes dashboard membre cliquables (stats + liens logiques) | `frontend/components/dashboard/MemberDashboard.tsx` |
| F4 | Rôle `setter_closer` (un seul champ `role`) | `backend/app/api/admin.py`, `auth_deps.py`, `member_classement.py`, `member_dashboard.py` ; `frontend/lib/api.ts`, `user-role*`, `MemberLeadsNav`, `member/leads/page.tsx` |
| F3+6 | Remise prospect en base centrale (NC) | `POST /member/classement/{id}/release-to-base`, modale `member/leads`, activité `release_to_base` |
| F2 | Pool « attente closing » + `delegation_notes` | `VALID_FILTRES` + `delegate-to-closing-pool`, migration `delegation_notes`, UI modale + bandeau contexte |
| F7 | Scripts marketing par secteur / hook / rôle | `backend/db/models/sales_script.py`, `GET /sales-scripts`, `GET/POST/PATCH/DELETE /admin/sales-scripts`, seed 18 (`services/sales_script_seed.py`), `PATCH` classement `script_used_id`, `frontend/components/member/ScriptSelector.tsx`, `frontend/app/scripts/page.tsx` |

**Migration SQLite** : `session.py` — colonne `script_used_id` sur `member_lead_classifications` ; table `sales_scripts` via `create_all` + seed au démarrage.

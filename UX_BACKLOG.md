# Backlog UX — LeadNexus

> Tâches **restantes** issues de l’analyse « UX Leads + Tutoriels » et du suivi post-implémentation.  
> **Document de référence** : cocher les cases au fil des livraisons ; ne pas supprimer les lignes sans décision explicite.

**Voir aussi** : [STATE.md](STATE.md) (jalons globaux) · [NAVIGATION.md](NAVIGATION.md) (carte des docs).

---

## Priorité moyenne

- [ ] **Pagination serveur** pour le **classement membre** (remplacer liste complète + pagination client sur `prometteur`, aligner sur le modèle « base centrale »).
- [ ] **Fil d’Ariane** sur **`/members/workspace/[userId]`** (harmoniser avec `Dashboard > …` comme sur `/member/leads/[id]`).
- [ ] **Aide visible** sur la liste **base centrale** : expliquer pourquoi certains leads n’apparaissent pas (`exclude_in_my_classement` / déjà classés).

## Priorité basse / qualité

- [ ] Composant **`Tooltip`** partagé (remplacer les `title` natifs ; cohérence mobile / accessibilité).
- [ ] **Couleurs** : éliminer les **hex résiduels** au profit de `M.*` (espace membre) et `T.*` (admin) partout où c’est encore en dur.
- [ ] **Présence temps réel** : libellé explicite du type **« Qui consulte »** (en plus du surlignage).

## Décisions produit / infra (hors quick win)

- [ ] **`deal_crm_complete` via modale « Changer de catégorie »** : aujourd’hui le backend **ne permet pas** au setter de basculer vers ce filtre en PATCH (flux CRM). **À traiter seulement** si évolution métier + API.
- [ ] **`middleware.ts` Next.js** pour l’auth (moins de flash de contenu, garde côté serveur des routes).
- [ ] **`AdminPageGate` / garde chargement** étendue à **toutes** les routes admin (au-delà des pages qui l’utilisent déjà).
- [ ] **MemberOnboarding** : enrichir (captures d’écran, interactions guidées) — amélioration continue.
- [ ] **Labs** (`/member/tutorial-lab`, `/member/tutorial-lab-closer`) : liens optionnels dans la **sidebar** membre (complément au bouton « ? » et aux titres de page).

---

## Déjà livré (ne pas re-traiter comme backlog)

- Aide **Disponible / Non contacté** (infobulle colonne statut, base centrale).
- **Attente closing** dans « Changer de catégorie » depuis **À closer** (API `delegate-to-closing-pool`).
- Bouton **« ? »** sur `/member/leads` (didacticiel par rôle).
- **Onboarding admin** (première visite, localStorage).
- **Sidebar closer pur** : libellé « Pools closing & pipeline » + texte d’aide.
- **Fil d’Ariane** sur **`/member/leads/[id]`**.
- **Titres** topbar pour **tutorial-lab** (`ROUTE_META` / `getMemberMeta`).
- **Tokens `M`** : pastille « En ligne », bloc profil sidebar (réduction hex).

---

*Dernière mise à jour du document : 2026-04-06.*

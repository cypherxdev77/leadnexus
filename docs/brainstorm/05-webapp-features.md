# 05 — Features de la Webapp

> Fichier : `05-webapp-features.md`  
> Priorité : Haute — interface principale de pilotage

---

## Accès et déploiement

- **Port** : 26000 (obligatoire, fixe)
- **Accès LAN** : `http://[IP_LOCALE]:26000`
- **Accès externe** : via routeur (port forwarding) ou reverse proxy (nginx/Caddy)
- **Framework** : Next.js App Router (TypeScript strict)
- **Styles** : Tailwind CSS + shadcn/ui (composants pré-stylés)
- **State management** : SWR ou React Query pour le fetching API
- **Responsive** : mobile-first, desktop optimisé

---

## Pages et sections

### 1. Dashboard QG (`/`)

**Vue principale** — résumé de l'activité en temps réel.

**Widgets** :
- **Compteur leads** : total en DB, nouveaux aujourd'hui, nouveaux cette semaine
- **Score qualité moyen** : gauge 0–10
- **Statut pipeline** : actif / en pause / erreur + indicateur temps réel (WebSocket)
- **File de jobs** : jobs en attente, en cours, terminés, échoués
- **Graphique** : courbe de génération de leads sur 7 jours / 30 jours
- **Top secteurs** : donut chart des secteurs les plus représentés
- **Activité récente** : flux live des derniers leads ingérés (WebSocket)
- **Alertes** : bannières si pipeline en erreur ou quota email atteint

**Actions rapides** :
- Bouton "Démarrer / Arrêter le pipeline"
- Bouton "Ajouter un lead manuellement"
- Bouton "Nouvelle campagne email"

---

### 2. Liste des Leads (`/leads`)

**Tableau paginé de tous les leads.**

**Colonnes affichées** :
- Nom d'entreprise
- Email principal
- Téléphone
- Secteur
- Catégorie
- Tags (badges colorés)
- Score qualité (badge coloré)
- Status
- Date d'ingestion

**Filtres avancés** (panneau latéral ou drawer) :
- Par score (min/max)
- Par secteur
- Par catégorie (arborescence)
- Par tag (multi-select)
- Par statut (new / contacted / qualified / rejected)
- Par date (plage)
- Par source
- Par pays
- Avec/sans email
- Avec/sans téléphone

**Recherche** :
- Recherche full-text sur : nom, email, URL, notes
- Résultats en temps réel (debounce 300ms)

**Actions bulk** :
- Sélectionner tout / désélectionner
- Assigner tags en masse
- Changer catégorie en masse
- Changer statut en masse
- Ajouter à une campagne email
- Exporter sélection (CSV)

---

### 3. Détail d'un Lead (`/leads/[id]`)

**Vue complète d'un lead individuel.**

**Sections** :

1. **Infos principales** : nom, URL (cliquable), emails (tous), téléphones (tous), adresse, pays
2. **Réseaux sociaux** : liens LinkedIn, Twitter, Facebook, Instagram (icônes cliquables)
3. **Score & qualité** : score affiché avec détail des critères (tooltip)
4. **Tags** : tags actuels + bouton d'ajout/suppression inline
5. **Catégorie** : catégorie actuelle + selector de changement
6. **Statut** : selector (new / contacted / qualified / rejected)
7. **Technologies** : badges des techno détectées
8. **Notes** : zone de texte libre éditable en place
9. **Historique** : timeline des actions (ajout, tags, envoi email)
10. **Campagnes** : liste des campagnes où ce lead a été inclus

**Actions** :
- Éditer les infos manuellement
- Copier l'email en un clic
- Supprimer le lead (avec confirmation)
- Ajouter à une campagne

---

### 4. Ajout manuel d'un lead (`/leads/new`)

**Formulaire d'ajout manuel.**

**Champs** :
- URL du site (optionnel si ajout 100% manuel)
- Nom de l'entreprise
- Emails (champ multi-valeur)
- Téléphones (champ multi-valeur)
- Adresse
- Pays
- Secteur
- Liens réseaux sociaux
- Catégorie (selector arborescence)
- Tags initiaux
- Notes
- Source (dropdown : manuel, CSV, autre)

**Comportement** :
- Si URL fournie : proposition de pré-remplissage via scraping à la demande
- Validation inline (email format, URL format)
- Sauvegarde avec feedback toast

---

### 5. Gestion des Tags (`/tags`)

**Page de gestion complète des tags.**

**Features** :
- Liste de tous les tags avec : nom, couleur, nombre de leads associés, type (auto/manuel)
- Créer un nouveau tag : nom, couleur, description
- Éditer un tag existant (inline ou modal)
- Supprimer un tag (avec confirmation + info sur les leads affectés)
- Filtrer les tags par type (auto/manuel)
- Rechercher un tag

**Règles** :
- Les tags auto (générés par le pipeline) sont identifiables visuellement (icône robot)
- Un tag supprimé est retiré de tous les leads associés
- Un tag peut être renommé sans impacter les leads (mise à jour en cascade)

---

### 6. Arborescence de Catégories (`/categories`)

**CRUD complet d'une arborescence de catégories.**

**Features** :
- **Vue arborescente** : affichage hiérarchique drag-and-drop
- **Créer** : nouvelle catégorie (avec choix du parent, couleur, icône)
- **Modifier** : renommer, changer de couleur/icône, changer le parent
- **Déplacer** : drag-and-drop dans l'arborescence
- **Supprimer** : avec choix de destination pour les leads orphelins
- **Compteur** : nombre de leads dans chaque catégorie (affiché en badge)

**Arborescence** :
- Profondeur illimitée théoriquement, recommandée ≤ 4 niveaux
- Collapsible/expandable
- Ordre des nœuds : modifiable (drag ou boutons haut/bas)

---

### 7. Campagnes Email (`/campaigns`)

**Gestion des campagnes d'emailing massif.**

**Liste des campagnes** :
- Tableau : nom, statut, destinataires, envoyés, erreurs, date
- Filtres : par statut (draft / scheduled / running / done)
- Action : voir détail, mettre en pause, reprendre, dupliquer

**Création d'une campagne** (`/campaigns/new`) :
1. **Infos** : nom de la campagne, objet email
2. **Ciblage** : filtres de sélection des leads (réutilise les filtres de la liste)
3. **Template** : éditeur HTML/texte + variables `{{company_name}}`, `{{email}}`, etc.
4. **Planification** : envoi immédiat ou date/heure précise
5. **Récapitulatif** : nombre de destinataires, aperçu, confirmation

**Détail d'une campagne** (`/campaigns/[id]`) :
- Statut temps réel (barre de progression si en cours)
- Liste des envois individuels (statut par lead)
- Statistiques : taux succès, erreurs, bounces

---

### 8. Monitoring Pipeline (`/pipeline`)

**Vue technique de l'état du pipeline de scraping.**

**Sections** :
- **Contrôles** : démarrer / arrêter / configurer (workers, délais, etc.)
- **Queue** : nombre de jobs en attente / en cours / terminés / échoués
- **Workers** : statut de chaque worker en temps réel (via WebSocket)
- **Logs live** : flux de logs en temps réel (filtrables par niveau)
- **Jobs échoués** : liste avec bouton "relancer"
- **Sources d'URLs** : gérer les listes d'URLs à scraper (import CSV, ajout manuel)
- **Statistiques** : graphiques de performance (sites/heure, taux succès)

---

## Composants partagés

- **Header** : navigation principale, statut pipeline (badge coloré)
- **Sidebar** : navigation latérale sur desktop
- **Toast notifications** : feedback actions (succès, erreur)
- **Modales de confirmation** : pour suppressions
- **Pagination** : composant réutilisable
- **Table** : composant de tableau avec tri/filtre générique
- **Badge coloré** : pour tags, statuts, scores
- **Score gauge** : composant visuel score 0–10
- **Category tree** : composant arborescence réutilisable

---

## Modules TypeScript correspondants

```
frontend/
  app/
    page.tsx                    # Dashboard
    leads/
      page.tsx                  # Liste leads
      [id]/page.tsx             # Détail lead
      new/page.tsx              # Ajout manuel
    tags/page.tsx               # Gestion tags
    categories/page.tsx         # Arborescence catégories
    campaigns/
      page.tsx                  # Liste campagnes
      new/page.tsx              # Création campagne
      [id]/page.tsx             # Détail campagne
    pipeline/page.tsx           # Monitoring pipeline
    api/                        # Routes proxy → FastAPI backend
  components/
    ui/                         # shadcn/ui components
    leads/                      # Composants spécifiques leads
    tags/                       # Composants tags
    categories/                 # Composants arborescence
    campaigns/                  # Composants campagnes
    pipeline/                   # Composants monitoring
    shared/                     # Toast, Badge, Table, Pagination, etc.
  hooks/
    useLeads.ts
    useTags.ts
    useCategories.ts
    useCampaigns.ts
    usePipeline.ts
    useWebSocket.ts
  lib/
    api.ts                      # Client HTTP vers proxy Next.js
    types.ts                    # Types TypeScript partagés
    utils.ts                    # Fonctions utilitaires
```

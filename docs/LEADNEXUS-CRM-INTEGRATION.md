# LeadNexus → CrmNexus : guide de mise à jour

Document **côté projet LeadNexus** pour brancher ou mettre à jour l’envoi de leads vers le CRM **CrmNexus** (API Next.js). La référence technique complète côté CRM reste [**INTEGRATION-API.md**](../INTEGRATION-API.md).

---

## 1. URLs à appeler

| Environnement | Base API CRM (direct) | Exemple |
|---------------|------------------------|---------|
| Développement local | `http://127.0.0.1:3100` | Backend Next dans le dépôt CrmNexus |
| Production | Selon déploiement (ex. `https://crmnexus.fr`) | Le préfixe `/api` est servi par le même hôte ou un reverse proxy |

**Si LeadNexus utilise un proxy interne** (ex. routes `/api/crm-integration/...` côté app LeadNexus), il suffit que ce proxy **transmette** vers les chemins CRM ci-dessous, avec les **mêmes** méthodes, en-têtes et corps JSON. Aucune URL CRM spécifique « LeadNexus » n’existe : tout passe par `/api/integration/...`.

| Opération | Méthode | Chemin CRM (réel) |
|-----------|---------|-------------------|
| Liste des entreprises cibles | `GET` | `/api/integration/companies` |
| Liste des leads (dédoublonnage) | `GET` | `/api/integration/leads?companyId=…` |
| Création d’un lead | `POST` | `/api/integration/leads` |
| Suppression d’un contact lead (révocation admin LeadNexus) | `DELETE` | `/api/integration/leads?companyId=…&contactId=…` |

**Prisma / migrations** : Le dépôt **LeadNexus** (backend Python + SQLAlchemy) **n’a pas** de `prisma/schema.prisma`. Le schéma Prisma et les commandes `npx prisma migrate deploy` concernent uniquement le dépôt **CrmNexus** (`backend/prisma/`). Voir `prisma/README.md` à la racine de LeadNexus.

---

## 2. Activation et authentification (obligatoire)

Côté serveur CrmNexus (`backend/.env`) :

- `ENABLE_INTEGRATION_API=true`
- `INTEGRATION_API_KEY` — **au moins 16 caractères**
- `INTEGRATION_LEAD_OWNER_EMAILS` — emails des utilisateurs dont les **adhésions entreprise** définissent quelles `companyId` sont autorisées

**Chaque requête** vers `/api/integration/*` doit inclure **une** des formes suivantes :

```http
X-Integration-Key: <INTEGRATION_API_KEY>
```

ou

```http
Authorization: Bearer <INTEGRATION_API_KEY>
```

Erreurs fréquentes : **403** si l’API intégration est désactivée ; **401** si la clé est absente, incorrecte ou trop courte.

### Variables côté LeadNexus (un seul fichier)

Ne pas multiplier les fichiers `.env` : les clés **`INTEGRATION_*`** sont définies dans le **`.env` à la racine du dépôt LeadNexus** (même fichier que `DATABASE_URL`, `NEXT_PUBLIC_*`, etc.).

| Variable | Rôle |
|----------|------|
| `INTEGRATION_API_KEY` | Même valeur que `INTEGRATION_API_KEY` côté CrmNexus (≥ 16 caractères). Obligatoire pour le proxy Next et pour la révocation côté backend Python. |
| `INTEGRATION_CRM_BASE_URL` | Optionnel. Défaut **local** : `http://127.0.0.1:3100` (aligné sur le fallback des routes `frontend/app/api/crm-integration/*` et sur `backend/app/config.py`). |

- **Backend FastAPI** : charge déjà la racine `.env` en dernier (`app/config.py` — ordre `backend/.env` → `backend/.env.secrets` → **`.env` racine**).
- **Next.js** : au chargement de `next.config.ts`, les lignes `INTEGRATION_*` du fichier **`../.env`** (depuis `frontend/`) sont appliquées à `process.env` pour les route handlers (`/api/crm-integration/...`), sans dupliquer la clé dans `frontend/.env.local`.

---

## 3. Corps JSON — `POST /api/integration/leads`

### Champs obligatoires

| Champ | Type | Description |
|-------|------|-------------|
| `companyId` | string | ID entreprise CRM (obtenu via `GET /api/integration/companies`). |
| `firstName` | string | Prénom. |
| `lastName` | string | Nom. |

### Champs optionnels (tous string sauf mention)

| Champ CRM | Usage |
|-----------|--------|
| `email` | Email (doit être valide si fourni). |
| `phone` | Téléphone. |
| `jobTitle` | Poste. |
| `companyName` | Raison sociale / nom d’entreprise affiché côté contact. |
| `siret` | SIRET. |
| `siren` | **SIREN** (9 chiffres), distinct du SIRET. |
| `legalForm` | Forme juridique (SAS, SARL, EURL…). |
| `vatNumber` | N° TVA. |
| `website` | URL (ex. lien fiche). |
| `addressStreet` | Ligne 1 d’adresse. |
| `addressLine2` | **Complément** d’adresse (bâtiment, étage, BP…). |
| `addressCity` | Ville. |
| `addressPostalCode` | Code postal. |
| `addressCountry` | Pays. |
| `source` | Source métier libre (ex. `LeadNexus-classement`). |
| `assignedUserId` | ID utilisateur CRM si attribution explicite. |
| `notes` | Notes libres (fusion possible avec contexte export LeadNexus). |
| `setterEmail` | Email du **setter** — contact CRM existant (même email) **mis à jour** (`segment` setter) ou **créé** ; lié au lead (`linkedSetterContactId`). |
| `closerEmail` | Email du **closer** — si membre CRM reconnu : `assignedUserId` sur le lead + deal ; **sinon** (ou sans fiche membre liée) : contact closer **créé ou réutilisé** ; deal avec `closerContactId` pour que l’admin lie ensuite le compte membre. |
| `autoCreateDeal` | `true` pour forcer un deal avec **closer** (`closerEmail` obligatoire) même sans setter. |
| `leadTemperature` | `cold` \| `warm` \| `hot` — injecté dans les notes CRM (bloc LeadNexus). |
| `leadImportance` | `low` \| `medium` \| `high` — idem. |
| `leadDescription` | Texte long (contexte, résumés) — ajouté aux notes CRM. |

### Comportement CRM (non modifiable par le client)

- `status` est **toujours** `"lead"`.
- `originLabel` est **toujours** `"LeadNexus"` pour tracer l’origine dans le CRM.
- Réponse **201** : peut inclure `setterContactId`, **`closerContactId`** (contact closer pour liaison admin) et `deal` si créé (setter + closer résolus, ou `autoCreateDeal`).

---

## 4. Mapping suggéré depuis LeadNexus (`client_legal` + fiche)

| Donnée LeadNexus | Champ CRM |
|-------------------|-----------|
| `first_name`, `last_name` | `firstName`, `lastName` |
| `email` | `email` |
| `phone` | `phone` |
| `company_legal_name` ou `company_name` (règle métier : priorité raison sociale) | `companyName` |
| `siret` | `siret` |
| `siren` | `siren` |
| `vat_number` | `vatNumber` |
| `legal_form` | `legalForm` |
| URL fiche | `website` |
| `address_line1` | `addressStreet` |
| `address_line2` | `addressLine2` |
| `postal_code` | `addressPostalCode` |
| `city` | `addressCity` |
| `country` | `addressCountry` |
| Notes légales + contexte export | `notes` (préfixe ou bloc structuré possible) |
| Email du **membre** propriétaire de la fiche classement (collaborateur LeadNexus, ex. setter) | `setterEmail` |
| Email du **closer** assigné sur la fiche « À closer » (si réservée) | `closerEmail` |
| Colonne **filtre** classement (prometteur, recontacter, etc.) | `leadTemperature` / `leadImportance` (dérivés côté client) |
| Notes fiche, secteur, délégation, blocs closing / appels | `leadDescription` (texte structuré) |
| Score / tags / meta / secteur (import depuis la base leads) | `leadTemperature` / `leadImportance` / `leadDescription` (vue admin leads) |

Si un champ CRM n’existait pas encore côté LeadNexus, les **trois** champs `siren`, `legalForm`, `addressLine2` sont désormais **première classe** dans l’API : plus besoin de tout mettre dans `notes` pour ceux-là (le reliquat peut toujours aller dans `notes`).

L’envoi depuis l’admin (**Membres → Classement → Envoyer CrmNexus**) transmet automatiquement `setterEmail` = email du propriétaire de la fiche et `closerEmail` = email du closer assigné lorsqu’il existe.

---

## 5. Flux recommandé

1. `GET /api/integration/companies` → l’utilisateur choisit une entreprise (`companyId`), ou tu réutilises un `companyId` déjà stocké en préférence utilisateur.
2. `GET /api/integration/leads?companyId=…&search=…` (optionnel) → éviter les doublons (email, téléphone, nom).
3. `POST /api/integration/leads` avec le corps JSON complet.
4. Après **201**, LeadNexus enregistre **`crm_external_contact_id`** (id du `contact` renvoyé) et **`crm_external_company_id`** (`companyId` choisi) via `POST /admin/member-classement/.../crm-mark-sent` avec corps optionnel `{ "crm_contact_id", "crm_company_id" }`.

### Révocation après envoi (admin)

Lorsqu’une fiche est **déjà marquée « envoyée »** au CRM, l’admin peut **révoquer** : suppression du contact côté CrmNexus (`DELETE` avec `companyId` + `contactId` si les identifiants sont en base), statut **`revoked`**, message au closer (champs `crm_realignement_message` / `crm_realignement_at`, comme pour le réalignement). Le closer peut **redemander** l’envoi CRM après correction.

Si aucun identifiant CRM n’a été stocké (anciennes fiches), l’admin peut cocher **forcer sans appel CRM** et supprimer manuellement le contact dans CrmNexus si besoin.

**Prérequis CrmNexus** : route `DELETE` sur `/api/integration/leads` (voir dépôt CrmNexus). Le proxy LeadNexus expose `DELETE /api/crm-integration/leads` avec la même query.

---

## 6. Exemple `curl` (direct CRM, port 3100)

```bash
export CRM_API="http://127.0.0.1:3100"
export KEY="votre-cle-integration-16-chars-min"

curl -sS -H "X-Integration-Key: $KEY" "$CRM_API/api/integration/companies"

curl -sS -H "X-Integration-Key: $KEY" \
  "$CRM_API/api/integration/leads?companyId=VOTRE_COMPANY_ID"

curl -sS -X POST \
  -H "Content-Type: application/json" \
  -H "X-Integration-Key: $KEY" \
  -d '{
    "companyId": "VOTRE_COMPANY_ID",
    "firstName": "Jean",
    "lastName": "Dupont",
    "email": "jean@example.com",
    "companyName": "Ma Société SAS",
    "siren": "123456789",
    "siret": "12345678900012",
    "legalForm": "SAS",
    "addressStreet": "10 rue de Paris",
    "addressLine2": "Bât. B",
    "addressPostalCode": "75001",
    "addressCity": "Paris",
    "addressCountry": "FR",
    "website": "https://example.com/fiche/123",
    "setterEmail": "setter@example.com",
    "closerEmail": "closer@example.com",
    "notes": "Import LeadNexus — fiche classement #…"
  }' \
  "$CRM_API/api/integration/leads"
```

Réponse attendue : **201** + JSON `{ "contact", "deal", "setterContactId" }` (CrmNexus récent) ; les champs `siren`, `legalForm`, `addressLine2` suivent le contact si fournis.

---

## 7. Checklist mise à jour code LeadNexus

- [x] Variables d’environnement : **`INTEGRATION_API_KEY`** (et optionnellement `INTEGRATION_CRM_BASE_URL`) dans le **`.env` racine** ; défaut local `http://127.0.0.1:3100` si URL absente.
- [x] Type `CreateIntegrationLeadBody` (`frontend/lib/crm-integration.ts`) : **`siren`**, **`legalForm`**, **`addressLine2`** en optionnel ; **`setterEmail`**, **`closerEmail`** (alignés CrmNexus).
- [x] Fonction de mapping `memberClassementToCrmBody` (`client_legal` + fiche → corps `POST`) : renseigne les champs quand disponibles.
- [x] UI « Envoyer vers le CRM » : **admin uniquement** — onglet Membres → Classement → fiches, bouton **Envoyer CrmNexus** sur chaque carte (`AdminMemberClassificationCards` + `MemberCrmIntegrationModal`). Les setters / closers n’ont pas accès à cet envoi depuis `/member/leads`.
- [ ] Tests manuels ou auto : `companies` → `leads` (liste) → `leads` (POST) avec complément d’adresse et SIREN.

### Erreur côté serveur CRM (pas un bug LeadNexus)

Si la console affiche **`Unknown argument commissionBasisPoints`** dans `prisma.contact.create` sur **CrmNexus** (chemin du type `.../CrmNexus/backend/...`), ce n’est **pas** corrigé dans le dépôt LeadNexus : c’est le backend **CrmNexus** qui doit être à jour (`backend/lib/contacts/crud.ts` — ne plus passer `commissionBasisPoints` au `create`, ou appliquer la migration Prisma + `prisma generate` sur le serveur). Après `git pull` sur CrmNexus, supprimer le cache de build **`rm -rf .next`** puis redémarrer.

---

## 8. Webhook entrant CrmNexus → LeadNexus (CA / dashboards)

Lorsqu’une **facture client** est modifiée dans CrmNexus, le backend CRM peut notifier LeadNexus pour déclencher un **rafraîchissement** des dashboards (bloc monétaire `paid-invoice-revenue`).

- **LeadNexus** : `POST /webhooks/crm-nexus` — variables `LEADNEXUS_WEBHOOK_SECRET` (≥ 16 car.), `LEADNEXUS_WEBHOOK_REQUIRE_LOOPBACK` (défaut `true`).
- **Corps JSON** : inclure **`companyId`** (même id que sur les factures / `GET paid-invoice-revenue`) pour que les clients ne revalident le CA que si le collaborateur a cette entreprise en **`integration_crm_company_id`** (page admin **Membres**). Sans `companyId`, comportement inchangé : tout le monde revalide le cache monétaire.
- **Documentation détaillée (mise en place côté CrmNexus)** : dans le dépôt **CrmNexus**, fichier **`docs/LEADNEXUS-WEBHOOK-REVENUE-SYNC.md`**.

---

## 9. Références

| Document | Contenu |
|----------|---------|
| [**INTEGRATION-API.md**](../INTEGRATION-API.md) | Auth, erreurs, sécurité, dépannage, fichiers sources CRM |
| [**BACKEND-SETUP.md**](../BACKEND-SETUP.md) | `.env`, migrations, démarrage API |

*Dernière mise à jour : révocation envoi CRM (`revoked`, `DELETE` intégration), identifiants CRM persistés au marquage « envoyé », chargement `INTEGRATION_*` depuis le `.env` racine dans `next.config.ts`.*

---

## 10. Rôles LeadNexus, classement et correspondance CRM (référence métier)

### Rôles côté LeadNexus

| Rôle API | Signification |
|----------|----------------|
| `setter` | Qualification / classement perso, accès base leads, **propriétaire** des fiches classement (`user_id` sur `member_lead_classifications`). |
| `closer` | Pool « À closer », prise en charge des fiches prometteur, demande d’envoi CRM. |
| `setter_closer` | **Les deux** : même utilisateur peut classer en setter **et** agir en closer (claim, closing, envoi CRM). |
| `member` (historique) | Traitée comme setter pour l’accès classement / base. |

### Attribution « automatique » vers le CRM (sans choix manuel d’UUID)

L’envoi **POST** vers CrmNexus ne force pas un `assignedUserId` arbitraire côté JSON : les **emails** suffisent.

1. **`setterEmail`** — toujours l’**email du collaborateur propriétaire de la fiche classement** (celui qui a créé / possède la ligne `MemberLeadClassification`). C’est le **setter** métier dans LeadNexus, quel que soit son rôle (`setter`, `setter_closer`, etc.).  
   Mappé dans `memberClassementToCrmBody` (`frontend/lib/crm-integration.ts`) depuis `setter_email` (fiche / admin).

2. **`closerEmail`** — l’**email du closer assigné** sur la fiche **uniquement si** `assigned_closer_id` est renseigné (fiche « À closer » ou « Attente closing » réservée à un closer). Sinon le champ peut être absent.

3. **Création de deal** — le corps inclut `autoCreateDeal: true` lorsqu’un closer est présent (`memberClassementToCrmBody`). Le CRM crée deal + liaisons selon **`setterEmail`** / **`closerEmail`**.

4. **Cas `setter_closer` (même personne setter et closer)**  
   Si le même utilisateur est **propriétaire** de la fiche **et** **assigné comme closer**, LeadNexus envoie **le même email** pour `setterEmail` et `closerEmail`. Côté **CrmNexus** (`POST /api/integration/leads`), le CRM :
   - résout le **membre** dont l’email correspond pour le **setter** et pour le **closer** ;
   - si l’entreprise CRM n’a qu’un **seul** rôle par personne (`setter` **ou** `closer`), une des deux résolutions peut échouer — d’où le rôle membre **`setter_closer`** dans CrmNexus (voir ci-dessous).

### Alignement CrmNexus : rôle membre `setter_closer`

Dans **CrmNexus**, le champ `company_member.role` accepte désormais **`setter_closer`** (en plus de `setter` et `closer`). Un membre avec ce rôle :

- est reconnu **à la fois** comme setter et comme closer lors de l’import LeadNexus (`resolveSetterUserId` / `resolveCloserUserId` sur l’email) ;
- apparaît dans les listes **assignation deal** (closers **et** setters) ;
- a un **template d’accès** pipeline = union des sections setter + closer (contacts, pipeline, devis, performance).

**Recommandation** : pour les collaborateurs **setter_closer** dans LeadNexus, attribuer le même rôle **`setter_closer`** sur l’entreprise CRM pour un seul compte membre cohérent.

### Fichiers utiles (LeadNexus)

| Fichier | Rôle |
|---------|------|
| `frontend/lib/crm-integration.ts` | `memberClassementToCrmBody`, `leadNexusToCrmBody` — construction du `POST` intégration. |
| `frontend/components/admin/AdminMemberClassificationCards.tsx` | Envoi admin vers CRM, marquage « envoyé ». |
| `backend/app/api/member_classement.py` | Fiche classement, `assigned_closer_id`, `user_id` propriétaire. |

### Fichiers utiles (CrmNexus)

| Fichier | Rôle |
|---------|------|
| `backend/app/api/integration/leads/route.ts` | `resolveSetterUserId` / `resolveCloserUserId`, `setterEmail` / `closerEmail`, deal créé. |
| `backend/lib/permissions/constants.ts` | Liste des rôles entreprise dont `setter_closer`. |
| `src/lib/dealAssignees.ts` | Filtres closers / setters pour les `<select>` pipeline. |

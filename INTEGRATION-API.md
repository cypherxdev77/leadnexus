# API d’intégration — entreprises & leads (machine)

Documentation complète pour brancher un **projet externe** (script, autre app, automation) sur le CRM **sans session navigateur**.

- **Base URL (dev)** : `http://127.0.0.1:3100` (API Next.js dans `backend/`)
- **Préfixe** : `/api/integration/…`
- **Données** : un **lead** est un enregistrement `Contact` avec `status: "lead"` (voir `backend/prisma/schema.prisma`)

---

## 1. Activation & variables d’environnement

Dans **`backend/.env`** (ne pas committer les secrets réels) :

| Variable | Obligatoire | Description |
|----------|-------------|-------------|
| `ENABLE_INTEGRATION_API` | Oui | Doit valoir exactement `true` pour activer les routes. Sinon toutes les réponses d’auth sont **403** « Integration API désactivée ». |
| `INTEGRATION_API_KEY` | Oui si activé | Chaîne **d’au moins 16 caractères**. Si absente ou trop courte, la clé est rejetée (**401**). |
| `INTEGRATION_LEAD_OWNER_EMAILS` | Non | Liste d’emails **séparés par des virgules**. Défaut dans le code : `aurelien.siccardi@proton.me`, `couspeyrechristopher.pro@gmail.com` (`backend/lib/integration/guard.ts`). |

**Périmètre métier** : pour chaque email configuré qui **existe** en base, on prend l’**union** des entreprises où cet utilisateur est **`CompanyMember`**. Seules ces entreprises sont exposées (liste) et acceptées (`companyId` sur les routes leads).

Exemple :

```env
ENABLE_INTEGRATION_API=true
INTEGRATION_API_KEY=votre-cle-secrete-longue-et-aleatoire
INTEGRATION_LEAD_OWNER_EMAILS=user1@example.com,user2@example.com
```

Référence également : `backend/.env.example` et section *API d’intégration* dans [BACKEND-SETUP.md](BACKEND-SETUP.md).

---

## 2. Authentification

Chaque requête vers `/api/integration/*` doit fournir la clé **d’une** des façons suivantes :

| Méthode | En-tête |
|---------|---------|
| Recommandée | `X-Integration-Key: <INTEGRATION_API_KEY>` |
| Alternative | `Authorization: Bearer <INTEGRATION_API_KEY>` |

La comparaison de clé utilise des empreintes SHA-256 (comportement défensif côté timing).

**Erreurs courantes**

| Code | Signification |
|------|----------------|
| **403** | `{"error":"Integration API désactivée"}` — `ENABLE_INTEGRATION_API` n’est pas `true`. |
| **401** | `{"error":"Non autorisé"}` — clé manquante, incorrecte, ou `INTEGRATION_API_KEY` invalide / trop court. |

---

## 3. Endpoints

### 3.1 `GET /api/integration/companies`

Liste les **entreprises** disponibles pour l’intégration (sélection d’un `companyId` côté client).

**Réponse 200**

```json
{
  "companies": [
    {
      "id": "cm…",
      "name": "Nom affiché",
      "slug": "slug-unique",
      "vertical": "generic"
    }
  ]
}
```

Les entreprises sont triées par **nom** (`asc`).

---

### 3.2 `GET /api/integration/leads`

Liste les **leads existants** pour une entreprise autorisée, afin de **contrôler les doublons** avant un `POST` (comparer surtout `email`, `phone`, nom/prénom).

**Query**

| Paramètre | Obligatoire | Description |
|-----------|-------------|-------------|
| `companyId` | Oui | Identifiant d’entreprise (doit être dans le périmètre intégration). |
| `search` | Non | Filtre sur prénom, nom, email, société du contact (même logique que `listContacts` côté CRM). |

**Exemple**

`GET /api/integration/leads?companyId=cm…&search=dupont`

**Réponse 200**

```json
{
  "companyId": "cm…",
  "leads": [
    {
      "id": "cm…",
      "firstName": "…",
      "lastName": "…",
      "email": "…",
      "phone": "…",
      "companyName": "…",
      "source": "…",
      "createdAt": "…",
      "updatedAt": "…"
    }
  ]
}
```

**Erreurs**

| Code | Corps typique |
|------|----------------|
| **400** | `{"error":"Paramètre companyId requis"}` |
| **403** | `{"error":"Entreprise non autorisée pour cette intégration"}` |

---

### 3.3 `POST /api/integration/leads`

Crée un **nouveau lead** (`Contact` avec `status: "lead"`).

**Corps JSON** (champs obligatoires + optionnels)

| Champ | Obligatoire | Description |
|-------|-------------|-------------|
| `companyId` | Oui | Entreprise cible (doit être autorisée). |
| `firstName` | Oui | |
| `lastName` | Oui | |
| `email` | Non | Si renseigné, doit être un email valide (Zod). |
| `phone` | Non | |
| `jobTitle` | Non | |
| `companyName` | Non | Société du contact (champ libre). |
| `siret` | Non | |
| `siren` | Non | SIREN (9 chiffres), distinct du SIRET. |
| `legalForm` | Non | Forme juridique (SAS, SARL…). |
| `vatNumber` | Non | |
| `website` | Non | |
| `addressStreet` | Non | Ligne 1 d’adresse. |
| `addressLine2` | Non | Complément d’adresse (bâtiment, BP…). |
| `addressCity` | Non | |
| `addressPostalCode` | Non | |
| `addressCountry` | Non | |
| `source` | Non | |
| `assignedUserId` | Non | |
| `notes` | Non | |

`status` n’est **pas** fourni par le client : il est **forcé** à `"lead"`.

Côté **CrmNexus**, une étiquette d’origine peut être appliquée automatiquement (`originLabel` / équivalent) pour tracer les imports **LeadNexus** — voir aussi [docs/LEADNEXUS-CRM-INTEGRATION.md](docs/LEADNEXUS-CRM-INTEGRATION.md) pour le mapping `client_legal` ↔ corps JSON.

**`createdByUserId`** : premier utilisateur (dans l’ordre des emails `INTEGRATION_LEAD_OWNER_EMAILS`) qui est **membre** de cette entreprise.

**Réponse 201** : objet contact créé (tel que renvoyé par Prisma, comme sur la route contacts classique).

**Erreurs**

| Code | Corps typique |
|------|----------------|
| **400** | `{"error":"Données invalides","details":…}` (Zod) |
| **403** | Entreprise non autorisée, ou aucun propriétaire d’intégration membre de l’entreprise |
| **403** | `{"error":"Aucun propriétaire d’intégration membre de cette entreprise"}` |
| **500** | Erreur serveur / base |

---

## 4. Flux recommandé (éviter les doublons)

1. `GET /api/integration/companies` → choisir un `companyId`.
2. `GET /api/integration/leads?companyId=…` (éventuellement `&search=…` sur l’email ou le nom).
3. Comparer avec le prospect à importer : **email** (normalisé en minuscules côté client), **téléphone**, **nom/prénom**.
4. Si pas de doublon : `POST /api/integration/leads` avec le même `companyId`.

> Le schéma Prisma **n’impose pas** l’unicité de l’email par entreprise pour les contacts : la déduplication reste **métier** + **liste** via le `GET`.

---

## 5. Sécurité

- **Ne pas** exposer en production sans contrôle réseau (localhost, VPN, firewall, IP allowlist).
- Ne **jamais** committer `INTEGRATION_API_KEY` ; rotation si fuite.
- Désactiver en prod (`ENABLE_INTEGRATION_API` absent ou `false`) si l’API n’est pas nécessaire.

---

## 6. Fichiers source (référence)

| Fichier | Rôle |
|---------|------|
| `backend/lib/integration/guard.ts` | Clé, emails, périmètre `CompanyMember`, `listIntegrationCompanies`, `integrationAuthErrorResponse` |
| `backend/app/api/integration/companies/route.ts` | `GET` companies |
| `backend/app/api/integration/leads/route.ts` | `GET` / `POST` leads |
| `backend/lib/contacts/crud.ts` | `createContact`, `listContacts` |

---

## 7. Exemples `curl`

```bash
export API=http://127.0.0.1:3100
export KEY='votre-cle-integration'

curl -sS -H "X-Integration-Key: $KEY" "$API/api/integration/companies"

curl -sS -H "X-Integration-Key: $KEY" \
  "$API/api/integration/leads?companyId=VOTRE_COMPANY_ID"

curl -sS -X POST -H "Content-Type: application/json" -H "X-Integration-Key: $KEY" \
  -d '{"companyId":"VOTRE_COMPANY_ID","firstName":"Jean","lastName":"Dupont","email":"jean@example.com"}' \
  "$API/api/integration/leads"
```

---

## 8. Dépannage

| Symptôme | Piste |
|----------|--------|
| **404** HTML « This page could not be found » | Backend pas à jour, mauvais `git pull`, ou serveur Next pas redémarré après ajout des routes. Vérifier `backend/app/api/integration/**`. |
| **403** désactivée | `ENABLE_INTEGRATION_API=true` dans le `.env` du **processus** qui tourne (redémarrer `next dev`). |
| **401** | Clé incorrecte ou `< 16` caractères ; en-tête manquant. |
| Liste vide `companies` | Aucun des emails configurés n’est en base ou aucun `CompanyMember` pour ces utilisateurs. |

---

*Document aligné sur le dépôt au moment de la rédaction — en cas d’écart, le code dans `backend/` fait foi.*

# Lead Nexus — branchement API CrmNexus (machine)

Guide **unique** pour configurer Lead Nexus (ou un proxy) : même auth et même préfixe pour **toutes** les routes `/api/integration/*`.

**Référence détaillée** : [INTEGRATION-API.md](INTEGRATION-API.md)  
**Import leads (flux complet)** : [LEADNEXUS-IMPORT-GUIDE.md](LEADNEXUS-IMPORT-GUIDE.md)  
**Dashboards monétaires (setters / closers)** : [LEADNEXUS-DASHBOARD-MONETAIRE.md](LEADNEXUS-DASHBOARD-MONETAIRE.md) — proxy `GET /api/crm-integration/paid-invoice-revenue` (même base locale et mêmes clés que §1).

---

## 0. Communication en **local** (développement)

Pour brancher Lead Nexus sur le CRM **sur la même machine** (cas le plus courant en dev) :

1. **Démarrer l’API CrmNexus** sur le port **3100** (dossier `backend/` du dépôt CrmNexus), par ex. `npm run dev` ou `bun run dev` dans `backend/` selon la stack du dépôt CrmNexus, ou la commande équivalente du monorepo (`dev:backend`).
2. **Côté Lead Nexus**, définir :
   - `CRM_API_BASE=http://127.0.0.1:3100`  
     (sans slash final ; `localhost` fonctionne aussi si vous préférez, restez cohérent avec les cookies / tests.)
   - `CRM_INTEGRATION_KEY` = **exactement** la valeur de `INTEGRATION_API_KEY` dans le **`backend/.env`** du CRM (≥ 16 caractères).
3. **Côté CRM** (`backend/.env`) : `ENABLE_INTEGRATION_API=true` et les mêmes clés / emails propriétaires que d’habitude — redémarrer le serveur Next après modification.

**Vérification rapide** :

```bash
curl -sS -H "X-Integration-Key: VOTRE_CLE" "http://127.0.0.1:3100/api/integration/companies"
```

**Autre machine sur le LAN** : remplacer `127.0.0.1` par l’**adresse IP locale** de la machine qui tourne le backend (ex. `http://192.168.1.x:3100`), et ouvrir le pare-feu si besoin.

**Navigateur (front Lead Nexus) → API CRM** : si l’app Lead Nexus appelle le CRM **directement depuis le navigateur** et que l’origine n’est pas la même (ex. `localhost:3001` → `127.0.0.1:3100`), le navigateur peut bloquer la requête (CORS). En local, privilégier un **appel depuis le serveur** Lead Nexus (route API / server action / `fetch` côté serveur Next.js) qui relaie vers `http://127.0.0.1:3100`, ou un **proxy** dans l’app Lead Nexus vers `/api/integration/*`.

---

## 1. Variables côté Lead Nexus

| Variable (exemple) | Usage |
|--------------------|--------|
| `CRM_API_BASE` | URL du backend CrmNexus **sans** slash final. **Local** : `http://127.0.0.1:3100` — **prod** : `https://votre-domaine-crm.fr` |
| `CRM_INTEGRATION_KEY` | Copie exacte de `INTEGRATION_API_KEY` du `.env` du **backend** CrmNexus (≥ 16 caractères). |

Toutes les URLs ci-dessous = `{CRM_API_BASE}/api/integration/...`

---

## 2. Authentification (obligatoire sur chaque requête)

Envoyer **une** des formes suivantes :

- **Recommandé** : en-tête `X-Integration-Key: <CRM_INTEGRATION_KEY>`
- **Alternative** : `Authorization: Bearer <CRM_INTEGRATION_KEY>`

**Erreurs** :

| HTTP | Signification |
|------|----------------|
| 403 | `Integration API désactivée` — côté CRM, `ENABLE_INTEGRATION_API` doit être `true`. |
| 401 | Clé absente, incorrecte, ou trop courte. |

---

## 3. Routes disponibles

### 3.1 `GET /api/integration/companies`

Liste les entreprises CRM autorisées pour l’intégration (pour choisir un `companyId`).

```http
GET {CRM_API_BASE}/api/integration/companies
X-Integration-Key: ***
```

Réponse typique : `{ "companies": [ { "id", "name", "slug", "vertical" } ] }`

---

### 3.2 `GET /api/integration/leads`

Liste les **leads** (`status: lead`) pour dédoublonnage avant import.

**Query** : `companyId` **obligatoire** ; optionnel : `search`, `emailExact`, `phoneExact`.

```http
GET {CRM_API_BASE}/api/integration/leads?companyId=COMPANY_ID&emailExact=prospect@example.com
X-Integration-Key: ***
```

---

### 3.3 `POST /api/integration/leads`

Crée un lead (et optionnellement un deal). Corps JSON : voir [INTEGRATION-API.md](INTEGRATION-API.md) § 3.4.

```http
POST {CRM_API_BASE}/api/integration/leads
Content-Type: application/json
X-Integration-Key: ***

{ "companyId": "...", "firstName": "...", "lastName": "...", ... }
```

---

### 3.4 `GET /api/integration/paid-invoice-revenue` *(nouveau)*

Retourne le **chiffre d’affaires facturé client au statut « Payée »** (`paid`), en **centimes**, ventilé par **closer** (utilisateur assigné au deal) et par **setter** (contact setter du deal).

**Query**

| Paramètre | Obligatoire | Description |
|-----------|-------------|-------------|
| `companyId` | Oui | ID entreprise (même périmètre que les autres routes intégration). |
| `month` | Non | `YYYY-MM` : filtre sur la date **`paidAt`** du mois en **UTC**. Si absent : toutes les factures payées (avec `paidAt` renseigné). |

```http
GET {CRM_API_BASE}/api/integration/paid-invoice-revenue?companyId=COMPANY_ID&month=2026-03
X-Integration-Key: ***
```

**Réponse 200 (champs utiles)**

| Champ | Description |
|-------|-------------|
| `period` | `"YYYY-MM"` si `month` fourni, sinon `"all"`. |
| `closers[]` | Par closer : `userId`, `userName`, `userEmail`, évent. `userEmailNormalized`, `paidInvoicesTotalCents`, `invoiceCount`. |
| `setters[]` | Par setter (contact) : `contactId`, `contactLabel`, `email`, évent. `emailNormalized`, `paidInvoicesTotalCents`, `invoiceCount`. |
| `grandTotalPaidClientInvoicesCents` | Somme des montants des factures éligibles (**chaque facture une seule fois**). |
| `unattributedPaidInvoiceCount` | *(Si exposé par le CRM)* Nombre de factures payées éligibles mais sans attribution closer/setter attendue. |

**Règles métier importantes**

- Comptent uniquement les factures **client** (`commercialPurpose` client), statut **`paid`**, pas les factures internes de type `closer_compensation`.
- L’attribution passe par le **deal** lié à la facture (`dealId`). Les factures créées **depuis un deal** dans le CRM ont ce lien ; les anciennes factures sans deal lié **n’apparaissent pas**.
- Un même montant peut être reflété à la fois dans un closer et un setter si le deal a **assignation** et **setter** ; le total global reste la somme des factures sans double comptage côté `grandTotalPaidClientInvoicesCents`.
- **Closer côté deal** : le deal doit avoir un **closer** = utilisateur dont l’**email** est celui du compte Lead Nexus (`assignedUserId` → email). Sinon la ligne `closers[]` pour cet utilisateur sera vide ou absente.

### Vérifications côté Lead Nexus (dashboard)

| Point | Détail |
|-------|--------|
| **companyId** | Même tenant que l’intégration : variable d’env `INTEGRATION_CRM_COMPANY_ID`, `CRM_COMPANY_ID` ou `INTEGRATION_DEFAULT_COMPANY_ID` (sinon `?companyId=` dans l’URL du proxy, sinon première entreprise `GET /companies`). |
| **month** | Même mois calendaire que le filtre **`paidAt`** des factures (**UTC** dans le CRM). Lead Nexus envoie `YYYY-MM` en **UTC** ; écarts possibles en fin de mois fuseau local. |
| **Matching email** | Comparer l’email connecté (ex. `closer@gmail.com`) à `closers[].userEmailNormalized` **ou** `userEmail` **sans tenir compte de la casse** (idem setters : `emailNormalized` / `email`). |
| **Test manuel** | `GET …/paid-invoice-revenue?companyId=…&month=YYYY-MM` → vérifier une entrée `closers` avec le bon email et un montant \> 0 ; consulter `unattributedPaidInvoiceCount` si des factures payées restent sans attribution. |

**Erreurs** : `400` (`companyId` manquant ou `month` invalide), `403` (entreprise hors périmètre intégration).

---

## 4. Exemple fetch (CA factures payées)

```ts
const base = process.env.CRM_API_BASE!;
const key = process.env.CRM_INTEGRATION_KEY!;
const companyId = "cmxxxxxxxx";

const url = new URL(`${base}/api/integration/paid-invoice-revenue`);
url.searchParams.set("companyId", companyId);
url.searchParams.set("month", "2026-03"); // optionnel

const res = await fetch(url.toString(), {
  headers: { "X-Integration-Key": key },
});

if (!res.ok) {
  const err = await res.json().catch(() => ({}));
  throw new Error(`${res.status} ${JSON.stringify(err)}`);
}

const data = await res.json();
// data.closers, data.setters, data.grandTotalPaidClientInvoicesCents (centimes)
```

---

## 5. Exemple `curl`

```bash
export CRM_API_BASE="http://127.0.0.1:3100"
export KEY="votre-cle-integration-16-chars-min"
export COMPANY_ID="cm..."

curl -sS -H "X-Integration-Key: $KEY" \
  "$CRM_API_BASE/api/integration/companies"

curl -sS -H "X-Integration-Key: $KEY" \
  "$CRM_API_BASE/api/integration/paid-invoice-revenue?companyId=$COMPANY_ID&month=2026-03"
```

---

## 6. Checklist côté CRM avant de brancher Lead Nexus

1. `ENABLE_INTEGRATION_API=true` et `INTEGRATION_API_KEY` (≥ 16 caractères) dans le `.env` du **processus** qui sert l’API (redémarrer après modification).
2. Les emails dans `INTEGRATION_LEAD_OWNER_EMAILS` correspondent à des **utilisateurs** en base, **membres** des entreprises à exposer.
3. Pour la route **paid-invoice-revenue** : les montants ne remontent que si les factures payées sont **liées à un deal** (création facture depuis le deal dans le CRM).

---

*Aligné sur le code dans `backend/app/api/integration/` — en cas d’écart, [INTEGRATION-API.md](INTEGRATION-API.md) et le code font foi.*

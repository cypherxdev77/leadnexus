# Dashboard membre — génération monétaire (CrmNexus)

Vue **setter** et **closer** sur le **dashboard membre** (`/` côté espace collaborateur) : **commission estimée** (`estimatedCommissionCents`) et **CA attribué** (`paidInvoicesTotalCents`), ventilés par email (aligné sur le CRM). Toggle **Mois UTC** / **Cumul toutes périodes** pour lever les ambiguïtés sur `paidAt`.

## API utilisée

- **CRM** : `GET /api/integration/paid-invoice-revenue` (voir [LEADNEXUS-API-BRANCHEMENT.md](LEADNEXUS-API-BRANCHEMENT.md) §3.4).
- **Lead Nexus (proxy Next)** : `GET /api/crm-integration/paid-invoice-revenue?month=YYYY-MM`  
  - Auth : même session Bearer que le reste de l’app.  
  - Réservé aux rôles **`setter`** et **`closer`**.  
  - Clé serveur : `INTEGRATION_API_KEY` ou `CRM_INTEGRATION_KEY` ; base : `INTEGRATION_CRM_BASE_URL` ou `CRM_API_BASE` (défaut local `http://127.0.0.1:3100`).

### `companyId` (même tenant que l’intégration)

Ordre de résolution côté proxy :

1. Query `?companyId=` sur l’appel au proxy.
2. **`integration_crm_company_id`** sur le compte utilisateur (assigné par l’admin, page **Membres** — tout collaborateur hors admin, ex. **Membre** ou setter / closer).
3. Variables d’environnement : **`INTEGRATION_CRM_COMPANY_ID`**, **`CRM_COMPANY_ID`** ou **`INTEGRATION_DEFAULT_COMPANY_ID`**.
4. Sinon : **première** entreprise renvoyée par `GET /api/integration/companies`.

**Webhook** : le corps peut inclure `"companyId"` ; le backend propage cette valeur dans l’événement temps réel — le navigateur ne revalide le bloc monétaire que si l’utilisateur est rattaché à cette entreprise (ou si `companyId` est absent).

## Paramètre `month`

- **`YYYY-MM`** : mois calendaire **UTC**, aligné sur le filtre **`paidAt`** des factures côté CRM (voir doc API — écarts possibles en fin de mois si comparaison en fuseau local).

## Matching utilisateur

- **Closer** : email du compte Lead Nexus comparé à `closers[].userEmailNormalized` **si présent**, sinon `userEmail` — **insensible à la casse**.
- **Setter** : idem avec `emailNormalized` / `email` sur `setters[]`.
- **CRM** : le **deal** doit avoir un closer dont l’email correspond au compte (`assignedUserId` → email utilisateur). Sinon la ligne closer reste vide pour cet utilisateur.

## Champs CRM affichés dans l’UI

- **`estimatedCommissionCents`** : montant principal « dans sa poche » (commission CRM).
- **`commissionBasisPoints`** : taux sur la fiche (1000 = 10 %) — affichage `÷ 100` en %.
- **`paidInvoicesTotalCents`** : CA facturé payé attribué à la ligne.
- **`unattributedPaidInvoiceCount`** : factures payées sans attribution deal / closer-setter complète.

### Rôle `setter_closer`

Matching **closer puis setter** : si l’email ne correspond qu’au contact setter du deal, la ligne closer seule ne suffit pas — l’UI retente automatiquement `setters[]`.

## Si « Total entreprise » reste à 0 €

Ce n’est **pas** un problème d’email : l’agrégat CRM ne voit **aucune** facture payée éligible pour le **`companyId`** et la **période** choisis.

1. **`paidAt` en UTC** : en mode « Mois UTC », une facture payée en fin de mois heure locale peut tomber dans un autre mois UTC — utiliser **Cumul toutes périodes** pour tester.
2. **`INTEGRATION_CRM_COMPANY_ID`** : sans variable, le proxy utilise la **1ʳᵉ** entreprise de `GET /companies` — ce n’est peut‑être pas celle où la facture a été créée. Fixer explicitement le même `companyId` que dans le CRM.
3. **Lien deal** : la facture doit être rattachée au pipeline (deal / devis → facture), statut **Payée**, `commercialPurpose` client.
4. Vérifier en direct : `GET …/paid-invoice-revenue?companyId=VOTRE_ID&month=YYYY-MM` avec la clé d’intégration.

## Test / validation

Après correction des données CRM :

```http
GET /api/integration/paid-invoice-revenue?companyId=…&month=YYYY-MM
```

Vérifier :

- `closers` contient une entrée avec le **bon email** et un montant **> 0** ;
- `unattributedPaidInvoiceCount` si des factures payées restent sans attribution.

## Fichiers

| Fichier | Rôle |
|---------|------|
| `frontend/app/api/crm-integration/paid-invoice-revenue/route.ts` | Proxy GET + résolution `companyId` |
| `frontend/lib/crm-integration-server-member.ts` | Garde auth setter/closer |
| `frontend/lib/crm-paid-revenue.ts` | Types + format EUR + matching email / UTC |
| `frontend/components/dashboard/MemberDashboard.tsx` | Bloc UI |

*Prérequis CRM : factures payées liées à un deal — voir checklist §6 de [LEADNEXUS-API-BRANCHEMENT.md](LEADNEXUS-API-BRANCHEMENT.md).*

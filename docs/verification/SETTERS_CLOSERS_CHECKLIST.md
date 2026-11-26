# Checklist manuelle — Features setters / closers

À exécuter dans le navigateur après déploiement ou en local (`frontend` + `backend`).

Les vérifications **API / TS / schéma** sont automatisées :

```bash
./scripts/run_verification_setters_closers.sh
```

**Note (2026-04-06)** : une exécution complète du script avec le **navigateur ouvert** sur l’app en parallèle n’a pas montré de régression (API, charge lecture, UI).

## F5 — Dashboard (liens)

| # | Action | Attendu |
|---|--------|---------|
| 1 | `/` connecté membre | Cartes stats visibles |
| 2 | Clic carte « En classement » | `/member/leads` |
| 3 | Clic « RDV posés » | `/member/leads?status=rdv` |
| 4 | Clic « Cumul À closer » / pool | `/member/leads?filtre=prometteur` |
| 5 | Clic « Tâches » | `/tasks` |
| 6 | Chevron / lien visible sur cartes | Indicateur cliquable |

## F4 — Rôle `setter_closer`

| # | Action | Attendu |
|---|--------|---------|
| 1 | Admin → Membres / classement | Option `Setter & Closer` dans le sélecteur de rôle |
| 2 | Attribuer puis se reconnecter | Accès colonnes setter + pool closer |

## F3+6 — Remise en base (NC)

| # | Action | Attendu |
|---|--------|---------|
| 1 | Filtre Non contacté | Bouton « Remettre en base » |
| 2 | Clic | Modale avertissement base centrale |
| 3 | Confirmer | Fiche retirée de la liste |

## F2 — Attente closing

| # | Action | Attendu |
|---|--------|---------|
| 1 | Filtre À closer | « Déléguer » / attente |
| 2 | Modale + texte | Fiche en « Attente closing » |
| 3 | Vue closer | Bandeau contexte délégation ; claim / release |

## F7 — Scripts vente

| # | Action | Attendu |
|---|--------|---------|
| 1 | Admin `/scripts` | Liste + création / désactivation |
| 2 | Détail fiche membre | `ScriptSelector` + badge « Script utilisé » |

## Non-régression rapide

- WebSocket / refresh liste après mutation (autre onglet).
- Workflow CRM closer (demande envoi) inchangé.

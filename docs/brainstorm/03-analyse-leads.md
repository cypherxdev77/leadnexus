# 03 — Module d'Analyse des Leads

> Fichier : `03-analyse-leads.md`  
> Priorité : Haute — détermine la qualité des leads générés

---

## Rôle du module

Le module d'analyse reçoit un `RawLeadData` (sortie du scraping) et produit un `EnrichedLead` prêt à être inséré en base. Il est responsable de :

1. **Valider** les données brutes (email valide, téléphone valide, URL accessible)
2. **Scorer** la qualité du lead (note de 0 à 10)
3. **Enrichir** les données (compléter les infos manquantes si possible)
4. **Segmenter** automatiquement le lead (catégorie, tags automatiques)
5. **Dédupliquer** (vérifier si le lead existe déjà en DB)

---

## Pipeline d'analyse

```
RawLeadData
     ↓
[1. Validation]          → Rejet si email invalide ET téléphone absent
     ↓
[2. Normalisation]       → Nettoyage champs, formatage emails/téléphones
     ↓
[3. Scoring qualité]     → Score 0–10 sur critères pondérés
     ↓
[4. Enrichissement]      → Complétion infos (optionnel, MVP léger)
     ↓
[5. Segmentation auto]   → Attribution catégorie + tags automatiques
     ↓
[6. Déduplication]       → Hash URL + email → vérification DB
     ↓
EnrichedLead → DB
```

---

## 1. Validation

**Règles de validation** :

| Champ | Règle | Action si échec |
|-------|-------|----------------|
| `url` | URL valide + HTTP 200 | Rejet |
| `emails` | Au moins 1 email valide (regex + MX check optionnel) | Avertissement si 0 |
| `company_name` | Non vide, longueur ≥ 2 | Fallback sur domaine |
| `http_status` | 200 ou 301/302 résolu | Rejet si 4xx/5xx |

**Seuil de rejet** : un lead est rejeté si :
- Aucun email ET aucun téléphone détecté
- HTTP status final = erreur (4xx/5xx)
- URL doublon exacte déjà en DB

---

## 2. Système de scoring (0–10)

**Critères pondérés** :

| Critère | Points max | Condition |
|---------|-----------|-----------|
| Email professionnel valide | 2 pts | Email non-générique (pas gmail/hotmail) |
| Numéro de téléphone | 1.5 pts | Format valide FR/international |
| Nom d'entreprise détecté | 1 pt | Non-vide, pertinent |
| Adresse physique | 1 pt | Présente |
| LinkedIn professionnel | 1 pt | Lien LinkedIn company |
| Description / meta description | 0.5 pt | Non vide, > 50 chars |
| Technologie détectée | 0.5 pt | Stack identifiée |
| Réseaux sociaux (hors LinkedIn) | 0.5 pt | Au moins 1 lien social |
| Secteur identifié | 0.5 pt | Secteur non-nul |
| Site fonctionnel (temps réponse < 3s) | 0.5 pt | Temps de chargement mesuré |

**Total max** : 10 points

**Segments par score** :
- **Score ≥ 8** : Lead Premium → tag automatique `premium`
- **Score 6–7** : Lead Qualifié → tag automatique `qualifié`
- **Score 4–5** : Lead Moyen → pas de tag automatique
- **Score < 4** : Lead Faible → tag automatique `faible`, exclu des campagnes par défaut

---

## 3. Enrichissement (MVP léger)

**Enrichissement interne (sans API externe)** :
- Déduction du **pays** depuis le TLD (`.fr` → France, `.de` → Allemagne)
- Déduction du **secteur** depuis les mots-clés du titre et de la description
- Formatage normalisé des **numéros de téléphone** (format E.164)
- Extraction du **domaine racine** (pour regroupement)

**Enrichissement externe (optionnel, V2)** :
- Clearbit API : enrichissement entreprise (effectif, CA, secteur précis)
- Hunter.io API : vérification et découverte d'emails
- SIRENE API (France) : validation SIRET/SIREN

**Décision MVP** : enrichissement interne uniquement. Les APIs externes sont des options V2 activables via feature flag dans `.env`.

---

## 4. Segmentation automatique

**Catégorie automatique** (heuristique sur secteur détecté) :

| Secteur détecté | Catégorie assignée |
|----------------|-------------------|
| e-commerce, boutique, shop | `E-commerce` |
| restaurant, café, hôtel | `Restauration & Hôtellerie` |
| cabinet, avocat, notaire | `Professions libérales` |
| médecin, clinique, santé | `Santé` |
| agence, marketing, digital | `Marketing & Agences` |
| construction, bâtiment | `BTP & Construction` |
| autre / non détecté | `Non classifié` |

**Tags automatiques** (appliqués si conditions) :

| Tag | Condition |
|-----|-----------|
| `premium` | Score ≥ 8 |
| `qualifié` | Score 6–7 |
| `faible` | Score < 4 |
| `email-professionnel` | Email non-générique |
| `a-telephone` | Téléphone présent |
| `linkedin-present` | Lien LinkedIn trouvé |
| `wordpress` | Technologie WordPress détectée |
| `nouveau` | Ingéré < 24h |

---

## 5. Déduplication

**Stratégie** :
- Hash SHA256 de l'URL normalisée (sans `www`, sans trailing slash, lowercase)
- Vérification en DB avant insertion → skip si hash existant
- Vérification secondaire sur email principal (warning si même email, URL différente)
- Les doublons exacts (même URL hash) sont comptabilisés mais non insérés

**Objectif** : taux de doublons en DB ≤ 1%

---

## Modules Python correspondants

```
backend/
  analysis/
    validator.py        # Validation des champs RawLeadData
    scorer.py           # Calcul du score qualité (0–10)
    enricher.py         # Enrichissement interne des données
    segmenter.py        # Attribution catégorie + tags automatiques
    deduplicator.py     # Hachage URL + vérification doublons DB
    models.py           # EnrichedLead (dataclass / Pydantic)
    pipeline.py         # Orchestration : RawLeadData → EnrichedLead
```

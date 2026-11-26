# Schéma de Base de Données — LeadsQG

## Tables

### `leads`
| Colonne | Type | Description |
|---------|------|-------------|
| id | INTEGER PK | Identifiant unique |
| url | VARCHAR(2048) | URL originale |
| url_hash | VARCHAR(64) UNIQUE | SHA256 de l'URL normalisée (déduplication) |
| final_url | VARCHAR(2048) | URL après redirections |
| company_name | VARCHAR(500) | Nom de l'entreprise |
| emails | JSON | Liste des emails détectés |
| primary_email | VARCHAR(320) | Email principal (contact@, info@...) |
| phones | JSON | Liste des téléphones |
| primary_phone | VARCHAR(50) | Téléphone principal |
| address | VARCHAR(1000) | Adresse physique |
| country | VARCHAR(100) | Pays (inféré depuis TLD) |
| social_links | JSON | Liens réseaux sociaux |
| sector | VARCHAR(200) | Secteur d'activité |
| detected_tech | JSON | Technologies détectées |
| meta_description | TEXT | Meta description de la page |
| quality_score | FLOAT | Score qualité (0.0–10.0) |
| category_id | FK → categories.id | Catégorie assignée |
| status | VARCHAR(50) | Statut: new, contacted, qualified, rejected |
| source | VARCHAR(200) | Source: playwright, manual, csv |
| scraped_at | DATETIME | Date du scraping |
| notes | TEXT | Notes libres |
| is_manual | BOOLEAN | Créé manuellement |
| created_at | DATETIME | Création |
| updated_at | DATETIME | Dernière modification |

### `tags`
| Colonne | Type | Description |
|---------|------|-------------|
| id | INTEGER PK | — |
| name | VARCHAR(200) UNIQUE | Nom du tag |
| slug | VARCHAR(200) UNIQUE | Slug URL-safe |
| color | VARCHAR(7) | Couleur hex (#6366f1) |
| description | VARCHAR(500) | Description |
| is_auto | BOOLEAN | Tag généré automatiquement |

### `lead_tags`
Table d'association many-to-many entre `leads` et `tags`.

### `categories`
Arborescence auto-référentielle via `parent_id → categories.id`.

### `email_campaigns`
Campagnes email avec template Jinja2, filtres leads, compteurs envois.

### `email_sends`
Un enregistrement par email envoyé (lead_id, email_address, status, sent_at).

### `scrape_jobs`
Un enregistrement par URL à scraper (status: pending/running/done/failed).

## Migrations Alembic

```bash
cd backend

# Créer une nouvelle migration
alembic revision --autogenerate -m "description_du_changement"

# Appliquer les migrations
alembic upgrade head

# Revenir en arrière
alembic downgrade -1
```

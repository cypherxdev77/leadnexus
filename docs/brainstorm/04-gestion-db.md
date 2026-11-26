# 04 — Gestion de la Base de Données

> Fichier : `04-gestion-db.md`  
> Priorité : Critique — fondation de toutes les données du projet

---

## Choix de la DB

**MVP** : SQLite avec mode WAL (Write-Ahead Logging) pour les accès concurrents  
**V2** : Migration PostgreSQL si volume > 100 000 leads ou accès multi-utilisateurs

**Justification SQLite MVP** :
- Zéro configuration serveur
- Fichier unique, facile à sauvegarder
- Performances suffisantes jusqu'à ~500k lignes avec WAL
- SQLAlchemy abstrait la migration future vers PostgreSQL

---

## Modèle de données — Tables

### Table `leads`

| Colonne | Type | Contrainte | Description |
|---------|------|-----------|-------------|
| `id` | INTEGER | PK, autoincrement | Identifiant unique |
| `url` | TEXT | NOT NULL, UNIQUE (hash) | URL scrapée |
| `url_hash` | TEXT | UNIQUE, INDEX | SHA256 de l'URL normalisée |
| `final_url` | TEXT | | URL finale après redirections |
| `company_name` | TEXT | | Nom de l'entreprise |
| `emails` | TEXT | | JSON array d'emails |
| `primary_email` | TEXT | INDEX | Email principal |
| `phones` | TEXT | | JSON array de téléphones |
| `primary_phone` | TEXT | | Téléphone principal |
| `address` | TEXT | | Adresse physique |
| `country` | TEXT | | Pays (déduit du TLD) |
| `social_links` | TEXT | | JSON object des liens sociaux |
| `sector` | TEXT | INDEX | Secteur d'activité |
| `detected_tech` | TEXT | | JSON array des techno détectées |
| `meta_description` | TEXT | | Meta description du site |
| `quality_score` | REAL | INDEX | Score qualité 0–10 |
| `category_id` | INTEGER | FK → categories | Catégorie assignée |
| `status` | TEXT | DEFAULT 'new' | new / contacted / qualified / rejected |
| `source` | TEXT | | Source de l'URL (annuaire, CSV, etc.) |
| `scraped_at` | DATETIME | INDEX | Timestamp du scraping |
| `created_at` | DATETIME | DEFAULT NOW | Date d'insertion en DB |
| `updated_at` | DATETIME | | Dernière mise à jour |
| `notes` | TEXT | | Notes manuelles |
| `is_manual` | BOOLEAN | DEFAULT FALSE | Lead ajouté manuellement |

### Table `tags`

| Colonne | Type | Contrainte | Description |
|---------|------|-----------|-------------|
| `id` | INTEGER | PK | Identifiant du tag |
| `name` | TEXT | UNIQUE, NOT NULL | Nom du tag |
| `slug` | TEXT | UNIQUE | Slug URL-safe |
| `color` | TEXT | | Couleur HEX (#RRGGBB) |
| `description` | TEXT | | Description optionnelle |
| `is_auto` | BOOLEAN | DEFAULT FALSE | Tag généré automatiquement |
| `created_at` | DATETIME | DEFAULT NOW | |

### Table `lead_tags` (table de jonction)

| Colonne | Type | Contrainte | Description |
|---------|------|-----------|-------------|
| `lead_id` | INTEGER | FK → leads | |
| `tag_id` | INTEGER | FK → tags | |
| `created_at` | DATETIME | DEFAULT NOW | |
| PK composite | | (lead_id, tag_id) | |

### Table `categories`

| Colonne | Type | Contrainte | Description |
|---------|------|-----------|-------------|
| `id` | INTEGER | PK | |
| `name` | TEXT | NOT NULL | Nom de la catégorie |
| `slug` | TEXT | UNIQUE | Slug URL-safe |
| `parent_id` | INTEGER | FK → categories (nullable) | Catégorie parente (arborescence) |
| `description` | TEXT | | |
| `color` | TEXT | | Couleur HEX |
| `icon` | TEXT | | Icône (ex: nom Lucide icon) |
| `order_index` | INTEGER | DEFAULT 0 | Ordre d'affichage |
| `created_at` | DATETIME | DEFAULT NOW | |
| `updated_at` | DATETIME | | |

### Table `email_campaigns`

| Colonne | Type | Contrainte | Description |
|---------|------|-----------|-------------|
| `id` | INTEGER | PK | |
| `name` | TEXT | NOT NULL | Nom de la campagne |
| `subject` | TEXT | NOT NULL | Objet de l'email |
| `body_template` | TEXT | NOT NULL | Template HTML/texte avec variables |
| `status` | TEXT | DEFAULT 'draft' | draft / scheduled / running / done / paused |
| `filter_query` | TEXT | | JSON des filtres leads ciblés |
| `total_recipients` | INTEGER | DEFAULT 0 | Nombre total de destinataires |
| `sent_count` | INTEGER | DEFAULT 0 | Emails envoyés |
| `error_count` | INTEGER | DEFAULT 0 | Emails en erreur |
| `scheduled_at` | DATETIME | | Planification d'envoi |
| `started_at` | DATETIME | | Démarrage réel |
| `completed_at` | DATETIME | | Fin d'envoi |
| `created_at` | DATETIME | DEFAULT NOW | |

### Table `email_sends`

| Colonne | Type | Contrainte | Description |
|---------|------|-----------|-------------|
| `id` | INTEGER | PK | |
| `campaign_id` | INTEGER | FK → email_campaigns | |
| `lead_id` | INTEGER | FK → leads | |
| `email_address` | TEXT | NOT NULL | Adresse utilisée |
| `status` | TEXT | DEFAULT 'pending' | pending / sent / failed / bounced |
| `sent_at` | DATETIME | | |
| `error_message` | TEXT | | Message d'erreur si échec |

### Table `scrape_jobs`

| Colonne | Type | Contrainte | Description |
|---------|------|-----------|-------------|
| `id` | INTEGER | PK | |
| `url` | TEXT | NOT NULL | URL à scraper |
| `status` | TEXT | DEFAULT 'pending' | pending / running / done / failed |
| `attempts` | INTEGER | DEFAULT 0 | Nombre de tentatives |
| `error_type` | TEXT | | Type d'erreur si échec |
| `error_message` | TEXT | | Message d'erreur |
| `created_at` | DATETIME | DEFAULT NOW | |
| `started_at` | DATETIME | | |
| `completed_at` | DATETIME | | |
| `lead_id` | INTEGER | FK → leads (nullable) | Lead généré si succès |
| `source` | TEXT | | Source de l'URL |

---

## Relations

```
leads ──< lead_tags >── tags
leads ──> categories (FK category_id)
categories ──> categories (FK parent_id, self-referential)
email_campaigns ──< email_sends >── leads
scrape_jobs ──> leads (FK lead_id, optionnel)
```

---

## Index et performances

**Index recommandés** :
- `leads.url_hash` (UNIQUE) — déduplication rapide
- `leads.primary_email` — recherche par email
- `leads.quality_score` — filtrage par score
- `leads.sector` — filtrage par secteur
- `leads.scraped_at` — tri chronologique
- `leads.category_id` — filtrage par catégorie
- `lead_tags(tag_id)` — récupération des leads par tag
- `scrape_jobs.status` — file de jobs en attente

---

## Migrations

**Outil** : Alembic (géré par SQLAlchemy)  
**Convention** : une migration = un fichier horodaté  
**Commandes** :
```bash
alembic revision --autogenerate -m "description"
alembic upgrade head
alembic downgrade -1
```

---

## Sauvegardes

**MVP** : copie du fichier `leadsqg.db` toutes les 6 heures vers `backups/`  
**V2** : backup automatique vers stockage distant (S3, Rclone)

---

## Modules Python correspondants

```
backend/
  db/
    base.py             # Déclaration SQLAlchemy Base
    session.py          # SessionFactory, get_db() dependency
    models/
      lead.py           # Modèle Lead + LeadTag
      tag.py            # Modèle Tag
      category.py       # Modèle Category
      email_campaign.py # Modèles EmailCampaign + EmailSend
      scrape_job.py     # Modèle ScrapeJob
    migrations/         # Alembic migrations
    repositories/
      lead_repo.py      # CRUD + filtres leads
      tag_repo.py       # CRUD tags
      category_repo.py  # CRUD catégories (arborescence)
      campaign_repo.py  # CRUD campagnes
      job_repo.py       # CRUD jobs scraping
```

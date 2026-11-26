# 08 — Structure du Projet

> Fichier : `08-structure-projet.md`  
> Priorité : Critique — référence pour toute la phase de développement

---

## Arborescence complète

```
LeadsQG/
│
├── .env                          # Variables d'environnement (jamais commité)
├── .env.example                  # Template .env à commiter
├── .gitignore
├── README.md                     # Documentation principale du projet
├── docker-compose.yml            # (optionnel, V2)
│
├── docs/                         # Documentation
│   ├── README.md                 # Index de la documentation
│   ├── brainstorm/               # Brainstorm initial (ce dossier)
│   ├── api/                      # Documentation API (auto-générée + compléments)
│   ├── db/                       # Schéma DB, ERD, migrations
│   ├── pipeline/                 # Docs pipeline scraping
│   ├── email/                    # Docs système email
│   └── deployment/               # Guide de déploiement
│
├── backend/                      # Backend Python pur
│   ├── pyproject.toml            # Config projet Python (ruff, mypy, pytest)
│   ├── alembic.ini               # Config Alembic
│   ├── alembic/                  # Migrations DB
│   │   ├── env.py
│   │   └── versions/
│   │
│   ├── app/                      # Application FastAPI principale
│   │   ├── __init__.py
│   │   ├── main.py               # Point d'entrée FastAPI (< 100 lignes)
│   │   ├── config.py             # Settings depuis .env (Pydantic BaseSettings)
│   │   ├── dependencies.py       # Dépendances FastAPI (get_db, etc.)
│   │   │
│   │   ├── api/                  # Routes FastAPI
│   │   │   ├── __init__.py
│   │   │   ├── leads.py          # CRUD routes leads
│   │   │   ├── tags.py           # CRUD routes tags
│   │   │   ├── categories.py     # CRUD routes catégories
│   │   │   ├── campaigns.py      # CRUD routes campagnes email
│   │   │   ├── pipeline.py       # Routes pipeline (start/stop/status)
│   │   │   └── websocket.py      # WebSocket endpoints
│   │   │
│   │   └── schemas/              # Schémas Pydantic (request/response)
│   │       ├── lead.py
│   │       ├── tag.py
│   │       ├── category.py
│   │       ├── campaign.py
│   │       └── job.py
│   │
│   ├── db/                       # Couche base de données
│   │   ├── __init__.py
│   │   ├── base.py               # SQLAlchemy declarative base
│   │   ├── session.py            # AsyncSession factory
│   │   ├── models/               # Modèles SQLAlchemy
│   │   │   ├── __init__.py
│   │   │   ├── lead.py           # Lead + LeadTag
│   │   │   ├── tag.py            # Tag
│   │   │   ├── category.py       # Category
│   │   │   ├── email_campaign.py # EmailCampaign + EmailSend
│   │   │   └── scrape_job.py     # ScrapeJob
│   │   └── repositories/         # Accès données (CRUD)
│   │       ├── __init__.py
│   │       ├── lead_repo.py
│   │       ├── tag_repo.py
│   │       ├── category_repo.py
│   │       ├── campaign_repo.py
│   │       └── job_repo.py
│   │
│   ├── scraping/                 # Pipeline de scraping
│   │   ├── __init__.py
│   │   ├── scheduler.py          # Planificateur de jobs
│   │   ├── pool.py               # Pool de workers asyncio
│   │   ├── worker.py             # Worker Playwright (1 contexte browser)
│   │   ├── extractor.py          # Extraction données depuis HTML
│   │   ├── normalizer.py         # Nettoyage et normalisation
│   │   ├── anti_ban.py           # Rotation UA, délais, proxys
│   │   ├── retry.py              # Logique de retry
│   │   └── models.py             # RawLeadData, ErrorRecord
│   │
│   ├── analysis/                 # Module d'analyse des leads
│   │   ├── __init__.py
│   │   ├── pipeline.py           # Orchestration RawLeadData → EnrichedLead
│   │   ├── validator.py          # Validation des champs
│   │   ├── scorer.py             # Calcul score qualité
│   │   ├── enricher.py           # Enrichissement interne
│   │   ├── segmenter.py          # Attribution catégorie + tags auto
│   │   ├── deduplicator.py       # Déduplication par hash
│   │   └── models.py             # EnrichedLead
│   │
│   ├── email/                    # Système d'envoi d'emails
│   │   ├── __init__.py
│   │   ├── sender.py             # Envoi SMTP smtplib
│   │   ├── template.py           # Rendu des templates
│   │   ├── campaign.py           # Orchestration campagne
│   │   ├── rate_limiter.py       # Contrôle du débit d'envoi
│   │   ├── bounce_handler.py     # Gestion des bounces
│   │   ├── scheduler.py          # Planification des campagnes
│   │   ├── config.py             # Config SMTP depuis .env
│   │   └── models.py             # CampaignStatus, SendResult
│   │
│   ├── services/                 # Services métier (orchestration)
│   │   ├── __init__.py
│   │   ├── lead_service.py       # Logique métier leads
│   │   ├── tag_service.py        # Logique métier tags
│   │   ├── category_service.py   # Logique métier catégories
│   │   ├── campaign_service.py   # Logique métier campagnes
│   │   └── pipeline_service.py   # Contrôle du pipeline global
│   │
│   └── tests/                    # Tests Python
│       ├── conftest.py
│       ├── unit/
│       │   ├── test_scorer.py
│       │   ├── test_validator.py
│       │   ├── test_deduplicator.py
│       │   └── test_template.py
│       └── integration/
│           ├── test_api_leads.py
│           ├── test_api_campaigns.py
│           └── test_pipeline.py
│
├── frontend/                     # Frontend TypeScript (Next.js)
│   ├── package.json
│   ├── tsconfig.json             # TypeScript strict
│   ├── next.config.ts            # Config Next.js (port 26000, rewrites)
│   ├── tailwind.config.ts
│   ├── eslint.config.mjs
│   ├── .prettierrc
│   │
│   ├── app/                      # Next.js App Router
│   │   ├── layout.tsx            # Layout racine
│   │   ├── page.tsx              # Dashboard (/)
│   │   ├── globals.css
│   │   │
│   │   ├── leads/
│   │   │   ├── page.tsx          # Liste leads
│   │   │   ├── new/page.tsx      # Ajout manuel
│   │   │   └── [id]/page.tsx     # Détail lead
│   │   │
│   │   ├── tags/
│   │   │   └── page.tsx
│   │   │
│   │   ├── categories/
│   │   │   └── page.tsx
│   │   │
│   │   ├── campaigns/
│   │   │   ├── page.tsx
│   │   │   ├── new/page.tsx
│   │   │   └── [id]/page.tsx
│   │   │
│   │   ├── pipeline/
│   │   │   └── page.tsx
│   │   │
│   │   └── api/                  # Proxy routes → FastAPI
│   │       ├── leads/
│   │       │   └── [...path]/route.ts
│   │       ├── tags/
│   │       │   └── [...path]/route.ts
│   │       ├── categories/
│   │       │   └── [...path]/route.ts
│   │       ├── campaigns/
│   │       │   └── [...path]/route.ts
│   │       └── pipeline/
│   │           └── [...path]/route.ts
│   │
│   ├── components/               # Composants React
│   │   ├── ui/                   # shadcn/ui (auto-générés)
│   │   ├── layout/               # Header, Sidebar, Footer
│   │   ├── dashboard/            # Widgets dashboard
│   │   ├── leads/                # Table, filtres, détail, formulaire
│   │   ├── tags/                 # Gestion tags
│   │   ├── categories/           # Arborescence
│   │   ├── campaigns/            # Campagnes email
│   │   ├── pipeline/             # Monitoring
│   │   └── shared/               # Toast, Badge, Pagination, Score gauge
│   │
│   ├── hooks/                    # React hooks custom
│   │   ├── useLeads.ts
│   │   ├── useTags.ts
│   │   ├── useCategories.ts
│   │   ├── useCampaigns.ts
│   │   ├── usePipeline.ts
│   │   └── useWebSocket.ts
│   │
│   ├── lib/                      # Utilitaires et config
│   │   ├── api.ts                # Client HTTP (fetch wrapper)
│   │   ├── types.ts              # Types TypeScript globaux
│   │   └── utils.ts              # cn(), formatDate(), etc.
│   │
│   └── public/                   # Assets statiques
│       └── favicon.ico
│
└── data/                         # Données générées (gitignorées)
    ├── leadsqg.db                # SQLite database
    ├── backups/                  # Sauvegardes automatiques DB
    └── logs/                     # Logs applicatifs
```

---

## Règle des 500 lignes

**Principe** : aucun fichier de code ne dépasse 500 lignes.

**Si un fichier dépasse 500 lignes** :
1. Identifier les responsabilités distinctes dans le fichier
2. Extraire chaque responsabilité dans un fichier séparé
3. Exemple : `lead_service.py` trop long → `lead_filter_service.py` + `lead_crud_service.py`

**Méthode de vérification** :
```bash
# Vérifier tous les fichiers Python > 500 lignes
find backend -name "*.py" | xargs wc -l | sort -rn | head -20

# Vérifier tous les fichiers TypeScript > 500 lignes
find frontend/app frontend/components frontend/hooks frontend/lib \
  -name "*.ts" -o -name "*.tsx" | xargs wc -l | sort -rn | head -20
```

---

## Convention de nommage

### Python
- Fichiers et dossiers : `snake_case`
- Classes : `PascalCase`
- Fonctions et variables : `snake_case`
- Constantes : `UPPER_SNAKE_CASE`

### TypeScript
- Fichiers composants : `PascalCase.tsx`
- Fichiers utilitaires/hooks : `camelCase.ts`
- Composants et types : `PascalCase`
- Variables et fonctions : `camelCase`
- Constantes : `UPPER_SNAKE_CASE`

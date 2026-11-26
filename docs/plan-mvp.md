# Plan MVP — LeadsQG

> Généré le : 2026-03-12 | Basé sur : `docs/brainstorm/`  
> Stack : Python 3.11+ / FastAPI / Playwright / SQLAlchemy+SQLite | TypeScript / Next.js 14 / Tailwind / SWR  
> Port public : **26000** | Port backend interne : **8000**

---

## Architecture globale

```
Client (Browser) :26000
        │
        ▼
Next.js App Router (TypeScript, port 26000)
  └── /app/api/[...proxy] → forward HTTP vers FastAPI :8000
        │
        ▼
FastAPI (Python, port 8000, non exposé)
  ├── Routes REST → Services → Repositories → SQLite (WAL)
  └── WebSocket /ws/* → Pipeline events temps réel
        │
        ├── scraping/   (Playwright async workers)
        ├── analysis/   (scoring, enrichissement, dédup)
        └── email/      (smtplib, ProtonMail, Jinja2)
```

---

## Structure des dossiers

```
Project/
├── .env                          # Secrets (gitignorés)
├── .env.example                  # Template à commiter
├── .gitignore
├── README.md
│
├── backend/
│   ├── pyproject.toml
│   ├── alembic.ini
│   ├── alembic/
│   │   ├── env.py
│   │   └── versions/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py               # Point d'entrée FastAPI
│   │   ├── config.py             # Pydantic BaseSettings
│   │   ├── dependencies.py       # get_db(), etc.
│   │   ├── api/
│   │   │   ├── __init__.py
│   │   │   ├── leads.py
│   │   │   ├── tags.py
│   │   │   ├── categories.py
│   │   │   ├── campaigns.py
│   │   │   ├── pipeline.py
│   │   │   └── websocket.py
│   │   └── schemas/
│   │       ├── lead.py
│   │       ├── tag.py
│   │       ├── category.py
│   │       ├── campaign.py
│   │       └── job.py
│   ├── db/
│   │   ├── __init__.py
│   │   ├── base.py
│   │   ├── session.py
│   │   ├── models/
│   │   │   ├── __init__.py
│   │   │   ├── lead.py
│   │   │   ├── tag.py
│   │   │   ├── category.py
│   │   │   ├── email_campaign.py
│   │   │   └── scrape_job.py
│   │   └── repositories/
│   │       ├── __init__.py
│   │       ├── lead_repo.py
│   │       ├── tag_repo.py
│   │       ├── category_repo.py
│   │       ├── campaign_repo.py
│   │       └── job_repo.py
│   ├── scraping/
│   │   ├── __init__.py
│   │   ├── scheduler.py
│   │   ├── pool.py
│   │   ├── worker.py
│   │   ├── extractor.py
│   │   ├── normalizer.py
│   │   ├── anti_ban.py
│   │   ├── retry.py
│   │   └── models.py
│   ├── analysis/
│   │   ├── __init__.py
│   │   ├── pipeline.py
│   │   ├── validator.py
│   │   ├── scorer.py
│   │   ├── enricher.py
│   │   ├── segmenter.py
│   │   ├── deduplicator.py
│   │   └── models.py
│   ├── email/
│   │   ├── __init__.py
│   │   ├── config.py
│   │   ├── sender.py
│   │   ├── template.py
│   │   ├── campaign.py
│   │   ├── rate_limiter.py
│   │   ├── bounce_handler.py
│   │   ├── scheduler.py
│   │   └── models.py
│   ├── services/
│   │   ├── __init__.py
│   │   ├── lead_service.py
│   │   ├── tag_service.py
│   │   ├── category_service.py
│   │   ├── campaign_service.py
│   │   └── pipeline_service.py
│   └── tests/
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
├── frontend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── next.config.ts
│   ├── tailwind.config.ts
│   ├── eslint.config.mjs
│   ├── .prettierrc
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx              # Dashboard
│   │   ├── globals.css
│   │   ├── leads/
│   │   │   ├── page.tsx
│   │   │   ├── new/page.tsx
│   │   │   └── [id]/page.tsx
│   │   ├── tags/page.tsx
│   │   ├── categories/page.tsx
│   │   ├── campaigns/
│   │   │   ├── page.tsx
│   │   │   ├── new/page.tsx
│   │   │   └── [id]/page.tsx
│   │   ├── pipeline/page.tsx
│   │   └── api/
│   │       ├── leads/[...path]/route.ts
│   │       ├── tags/[...path]/route.ts
│   │       ├── categories/[...path]/route.ts
│   │       ├── campaigns/[...path]/route.ts
│   │       └── pipeline/[...path]/route.ts
│   ├── components/
│   │   ├── ui/                   # shadcn/ui (auto-générés)
│   │   ├── layout/               # Header.tsx, Sidebar.tsx, AppShell.tsx
│   │   ├── dashboard/            # StatsWidget.tsx, LiveFeed.tsx, QueueGauge.tsx
│   │   ├── leads/                # LeadsTable.tsx, LeadFilters.tsx, LeadCard.tsx, LeadForm.tsx
│   │   ├── tags/                 # TagsList.tsx, TagBadge.tsx, TagForm.tsx
│   │   ├── categories/           # CategoryTree.tsx, CategoryNode.tsx, CategoryForm.tsx
│   │   ├── campaigns/            # CampaignsList.tsx, CampaignForm.tsx, TemplateEditor.tsx
│   │   ├── pipeline/             # PipelineStatus.tsx, LogViewer.tsx, JobsTable.tsx
│   │   └── shared/               # Pagination.tsx, ScoreGauge.tsx, StatusBadge.tsx, Toast.tsx
│   ├── hooks/
│   │   ├── useLeads.ts
│   │   ├── useTags.ts
│   │   ├── useCategories.ts
│   │   ├── useCampaigns.ts
│   │   ├── usePipeline.ts
│   │   └── useWebSocket.ts
│   └── lib/
│       ├── api.ts
│       ├── types.ts
│       └── utils.ts
│
├── data/                         # Gitignorés
│   ├── leadsqg.db
│   ├── backups/
│   └── logs/
│
└── docs/
    ├── plan-mvp.md               # Ce fichier
    ├── brainstorm/               # Fichiers d'exploration
    ├── api/
    ├── db/
    ├── pipeline/
    ├── email/
    └── deployment/
```

---

## Règles d'or (applicables à chaque phase)

| # | Règle | Vérification |
|---|-------|-------------|
| 1 | **Max 500 lignes par fichier** `.py` `.ts` `.tsx` | `find backend -name "*.py" -exec wc -l {} + \| awk '$1>500'` |
| 2 | **100% modulaire** — pas d'import circulaire, modules découplés | `mypy --strict backend/` |
| 3 | **Docs à jour** après chaque modification de feature | Vérification manuelle avant commit |
| 4 | **Typage strict** — mypy strict Python, TypeScript `"strict": true` | `ruff check && mypy` / `tsc --noEmit` |
| 5 | **Gestion erreurs explicite** — pas de `except: pass`, pas de `.catch(console.error)` | Review code |
| 6 | **Secrets dans `.env`** uniquement, jamais dans le code | `grep -r "password\|secret" backend/ --include="*.py"` |
| 7 | **Tests avant merge** — couverture ≥ 90% sur modules critiques | `pytest --cov` |

---

## Phase 0 — Setup & Configuration

**Objectif** : Mettre en place l'intégralité des fondations du projet. À la fin de cette phase, les deux apps démarrent sans erreur, les outils qualité passent, la DB est vide mais opérationnelle.

**Durée estimée** : 1–2 jours  
**Dépendances** : aucune

### Fichiers à créer

#### `.env.example`
```
# Backend
DATABASE_URL=sqlite:///./data/leadsqg.db
BACKEND_PORT=8000
SCRAPING_WORKERS=4
SCRAPING_DELAY_MIN=1
SCRAPING_DELAY_MAX=5
LOG_LEVEL=INFO

# Frontend
NEXT_PUBLIC_API_URL=http://localhost:8000
PORT=26000

# Email ProtonMail
PROTONMAIL_SMTP_HOST=smtp.protonmail.ch
PROTONMAIL_SMTP_PORT=587
PROTONMAIL_SMTP_USER=
PROTONMAIL_SMTP_PASSWORD=<remplacer>
PROTONMAIL_FROM_NAME=LeadsQG
PROTONMAIL_FROM_EMAIL=

# Feature flags
ENABLE_PROXY_ROTATION=false
ENABLE_EXTERNAL_ENRICHMENT=false
```

#### `backend/pyproject.toml`
Configuration centralisée : dépendances, ruff, mypy, pytest.
```toml
[project]
name = "leadsqg-backend"
version = "0.1.0"
requires-python = ">=3.11"
dependencies = [
    "fastapi>=0.110",
    "uvicorn[standard]>=0.27",
    "sqlalchemy>=2.0",
    "aiosqlite>=0.20",
    "alembic>=1.13",
    "playwright>=1.40",
    "pydantic-settings>=2.0",
    "aiofiles>=23.0",
    "jinja2>=3.1",
]
[project.optional-dependencies]
dev = ["ruff>=0.3", "mypy>=1.8", "pytest>=8.0", "pytest-asyncio>=0.23", "httpx>=0.27"]

[tool.ruff]
line-length = 100
target-version = "py311"
[tool.ruff.lint]
select = ["E", "F", "W", "I", "N", "UP", "B", "C4", "SIM"]

[tool.mypy]
strict = true
python_version = "3.11"

[tool.pytest.ini_options]
asyncio_mode = "auto"
testpaths = ["tests"]
```

#### `backend/app/config.py`
- Classe `Settings(BaseSettings)` : champs DATABASE_URL, BACKEND_PORT, SCRAPING_WORKERS, SCRAPING_DELAY_MIN/MAX, PROTONMAIL_*, ENABLE_* flags
- Fonction `get_settings() -> Settings` (cached via `@lru_cache`)

#### `backend/app/main.py`
- Création de l'app FastAPI avec title, version, lifespan
- Inclusion des routers : leads, tags, categories, campaigns, pipeline, websocket
- Middleware CORS (origins localhost:26000)
- Handler d'événement startup : création des tables si nécessaire

#### `backend/app/dependencies.py`
- `async_generator get_db()` → `AsyncSession` depuis la factory
- `Annotated[AsyncSession, Depends(get_db)]` exporté comme `DBSession`

#### `backend/alembic.ini`
- `script_location = alembic`
- `sqlalchemy.url` lu depuis env

#### `backend/alembic/env.py`
- Import des modèles pour autogenerate
- Configuration async avec `run_async_migrations()`

#### `frontend/next.config.ts`
```typescript
// Écoute sur le port 26000, rewrites vers FastAPI désactivés
// (proxy géré par les Route Handlers dans /app/api/)
const nextConfig = {
  env: { BACKEND_URL: "http://localhost:8000" },
};
```

#### `frontend/tailwind.config.ts`
- Content : `./app/**/*.{ts,tsx}`, `./components/**/*.{ts,tsx}`
- Theme extend : couleurs brand, police Inter

#### `frontend/.prettierrc`
```json
{ "semi": true, "singleQuote": false, "tabWidth": 2, "trailingComma": "all", "printWidth": 100 }
```

#### `frontend/tsconfig.json`
- `"strict": true`, `"noUncheckedIndexedAccess": true`, `paths: { "@/*": ["./*"] }`

#### `frontend/eslint.config.mjs`
- Extend `eslint-config-next`, règles : `no-console: warn`, `no-unused-vars: error`

### Critères de done — Phase 0

- [ ] `cd backend && pip install -e ".[dev]"` s'exécute sans erreur
- [ ] `cd backend && ruff check .` — 0 erreur
- [ ] `cd backend && mypy app/` — 0 erreur (sur fichiers créés)
- [ ] `cd backend && uvicorn app.main:app --port 8000` démarre sans erreur
- [ ] `cd frontend && bun install` s'exécute sans erreur
- [ ] `cd frontend && bun run build` passe (ou `bun run dev` démarre sur :26000)
- [ ] `cd frontend && bun run lint` — 0 erreur
- [ ] `.env.example` contient toutes les variables documentées
- [ ] Dossier `data/` créé avec `.gitkeep`

---

## Phase 1 — Modèles DB, Migrations, Repositories

**Objectif** : Définir l'intégralité du schéma de données avec SQLAlchemy, générer les migrations Alembic, et implémenter les repositories CRUD.

**Durée estimée** : 1–2 jours  
**Dépendances** : Phase 0

### Fichiers à créer

#### `backend/db/base.py`
- `Base = DeclarativeBase()` SQLAlchemy 2.0
- `TimestampMixin` : colonnes `created_at`, `updated_at` avec default/onupdate

#### `backend/db/session.py`
- `engine = create_async_engine(DATABASE_URL, echo=False)` avec `connect_args={"check_same_thread": False}`
- `AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False)`
- `async def init_db()` — crée les tables via `Base.metadata.create_all`

#### `backend/db/models/lead.py`
Classe `Lead(Base, TimestampMixin)` :
- Colonnes : id, url, url_hash (UNIQUE, INDEX), final_url, company_name, emails (JSON), primary_email (INDEX), phones (JSON), primary_phone, address, country, social_links (JSON), sector (INDEX), detected_tech (JSON), meta_description, quality_score (INDEX), category_id (FK), status (DEFAULT 'new'), source, scraped_at (INDEX), notes, is_manual
- Relation : `tags` → `Tag` via secondary `lead_tags`
- Relation : `category` → `Category`

Classe `LeadTag(Base)` :
- Colonnes : lead_id (FK PK), tag_id (FK PK), created_at
- Index composite (lead_id, tag_id)

#### `backend/db/models/tag.py`
Classe `Tag(Base, TimestampMixin)` :
- Colonnes : id, name (UNIQUE NOT NULL), slug (UNIQUE), color, description, is_auto (DEFAULT False)

#### `backend/db/models/category.py`
Classe `Category(Base, TimestampMixin)` :
- Colonnes : id, name (NOT NULL), slug (UNIQUE), parent_id (FK self-referential nullable), description, color, icon, order_index (DEFAULT 0)
- Relation self-referential : `children` → `Category`, `parent` → `Category`

#### `backend/db/models/email_campaign.py`
Classe `EmailCampaign(Base, TimestampMixin)` :
- Colonnes : id, name, subject, body_template (Text), status (DEFAULT 'draft'), filter_query (JSON), total_recipients, sent_count, error_count, scheduled_at, started_at, completed_at

Classe `EmailSend(Base)` :
- Colonnes : id, campaign_id (FK), lead_id (FK), email_address, status (DEFAULT 'pending'), sent_at, error_message

#### `backend/db/models/scrape_job.py`
Classe `ScrapeJob(Base, TimestampMixin)` :
- Colonnes : id, url (NOT NULL), status (DEFAULT 'pending', INDEX), attempts (DEFAULT 0), error_type, error_message, started_at, completed_at, lead_id (FK nullable), source

#### `backend/db/models/__init__.py`
Re-export de tous les modèles pour que Alembic les détecte.

#### `backend/db/repositories/lead_repo.py`
Fonctions async :
- `create_lead(db, data: LeadCreate) -> Lead`
- `get_lead(db, lead_id: int) -> Lead | None`
- `get_leads(db, filters: LeadFilters, page: int, size: int) -> tuple[list[Lead], int]`
- `update_lead(db, lead_id: int, data: LeadUpdate) -> Lead | None`
- `delete_lead(db, lead_id: int) -> bool`
- `get_lead_by_hash(db, url_hash: str) -> Lead | None`
- `add_tag_to_lead(db, lead_id: int, tag_id: int) -> None`
- `remove_tag_from_lead(db, lead_id: int, tag_id: int) -> None`

#### `backend/db/repositories/tag_repo.py`
Fonctions async :
- `create_tag(db, data: TagCreate) -> Tag`
- `get_tag(db, tag_id: int) -> Tag | None`
- `get_tags(db, skip: int, limit: int) -> list[Tag]`
- `update_tag(db, tag_id: int, data: TagUpdate) -> Tag | None`
- `delete_tag(db, tag_id: int) -> bool`
- `get_tag_by_slug(db, slug: str) -> Tag | None`

#### `backend/db/repositories/category_repo.py`
Fonctions async :
- `create_category(db, data: CategoryCreate) -> Category`
- `get_category(db, cat_id: int) -> Category | None`
- `get_categories_tree(db) -> list[Category]` (charge eager les enfants)
- `update_category(db, cat_id: int, data: CategoryUpdate) -> Category | None`
- `delete_category(db, cat_id: int) -> bool`
- `move_category(db, cat_id: int, new_parent_id: int | None) -> Category`

#### `backend/db/repositories/campaign_repo.py`
Fonctions async :
- `create_campaign(db, data: CampaignCreate) -> EmailCampaign`
- `get_campaign(db, campaign_id: int) -> EmailCampaign | None`
- `get_campaigns(db, skip: int, limit: int) -> list[EmailCampaign]`
- `update_campaign(db, campaign_id: int, data: CampaignUpdate) -> EmailCampaign | None`
- `delete_campaign(db, campaign_id: int) -> bool`
- `create_send(db, data: SendCreate) -> EmailSend`
- `update_send_status(db, send_id: int, status: str, error: str | None) -> None`
- `get_sends_for_campaign(db, campaign_id: int) -> list[EmailSend]`

#### `backend/db/repositories/job_repo.py`
Fonctions async :
- `create_job(db, url: str, source: str) -> ScrapeJob`
- `get_pending_jobs(db, limit: int) -> list[ScrapeJob]`
- `mark_job_running(db, job_id: int) -> None`
- `mark_job_done(db, job_id: int, lead_id: int) -> None`
- `mark_job_failed(db, job_id: int, error_type: str, error_msg: str) -> None`
- `get_jobs(db, status: str | None, page: int, size: int) -> tuple[list[ScrapeJob], int]`
- `count_jobs_by_status(db) -> dict[str, int]`

#### Migration Alembic initiale
```bash
alembic revision --autogenerate -m "initial_schema"
alembic upgrade head
```

### Critères de done — Phase 1

- [ ] `alembic upgrade head` s'exécute sans erreur, tables créées
- [ ] `alembic downgrade -1` puis `alembic upgrade head` — idempotent
- [ ] Tous les modèles importables sans erreur circulaire
- [ ] Chaque repository testé manuellement via un script de smoke test
- [ ] `mypy db/` sans erreur
- [ ] Aucun fichier modèle > 200 lignes (sinon découper)

---

## Phase 2 — Pipeline de Scraping

**Objectif** : Implémenter le pipeline complet de scraping asynchrone : scheduler de jobs → pool de workers Playwright → extraction → normalisation → persistance DB, avec anti-ban et retry.

**Durée estimée** : 2–3 jours  
**Dépendances** : Phase 1

### Fichiers à créer

#### `backend/scraping/models.py`
Dataclasses :
- `RawLeadData` : url, final_url, html_content, emails: list[str], phones: list[str], company_name, address, social_links: dict, detected_tech: list[str], meta_description, scraped_at, source, error: str | None
- `ErrorRecord` : url, error_type, error_message, timestamp, attempts

#### `backend/scraping/anti_ban.py`
- `USER_AGENTS: list[str]` — liste de 20+ UA réels
- `async def get_random_ua() -> str`
- `async def random_delay(min_s: float, max_s: float) -> None` — `asyncio.sleep` aléatoire
- `class BrowserContextConfig` : dataclass avec UA, viewport, locale, timezone
- `def get_random_context_config() -> BrowserContextConfig`

#### `backend/scraping/retry.py`
- `class RetryConfig` : max_attempts=3, base_delay=2.0, backoff_factor=2.0
- `async def with_retry(coro_fn, config: RetryConfig, job_id: int) -> Any` — wrapper retry avec backoff exponentiel, log de chaque tentative

#### `backend/scraping/extractor.py`
- `def extract_emails(html: str, url: str) -> list[str]` — regex + filtre domaines invalides
- `def extract_phones(html: str) -> list[str]` — regex multi-formats
- `def extract_company_name(html: str, url: str) -> str` — depuis og:site_name, title, h1
- `def extract_address(html: str) -> str | None` — patterns adresse
- `def extract_social_links(html: str) -> dict[str, str]` — LinkedIn, Twitter, Facebook, Instagram
- `def extract_meta_description(html: str) -> str | None`
- `def detect_technologies(html: str, headers: dict) -> list[str]` — WordPress, Shopify, React, etc.
- `def extract_all(html: str, url: str, final_url: str, headers: dict) -> dict` — agrège tout

#### `backend/scraping/normalizer.py`
- `def normalize_url(url: str) -> str` — lowercase, strip trailing slash, supprime utm_*
- `def compute_url_hash(url: str) -> str` — SHA256 de l'URL normalisée
- `def normalize_email(email: str) -> str` — lowercase, strip
- `def normalize_phone(phone: str) -> str` — format E.164 si possible
- `def deduplicate_list(items: list[str]) -> list[str]`

#### `backend/scraping/worker.py`
- `class ScrapingWorker` :
  - `__init__(self, worker_id: int, config: Settings)`
  - `async def start(self)` — lance le browser Playwright Chromium
  - `async def stop(self)` — ferme browser
  - `async def scrape(self, job: ScrapeJob) -> RawLeadData` — navigue vers l'URL, attend DOM, extrait, retourne RawLeadData
  - Utilise `anti_ban.get_random_context_config()` pour chaque contexte
  - Timeout configurable (DEFAULT 30s)

#### `backend/scraping/pool.py`
- `class WorkerPool` :
  - `__init__(self, size: int, config: Settings)`
  - `async def start(self)` — crée et démarre N workers
  - `async def stop(self)` — arrête tous les workers proprement
  - `async def process_job(self, job: ScrapeJob) -> RawLeadData` — dispatch vers un worker disponible (asyncio.Semaphore)
  - Compteur de workers actifs, émission d'events WebSocket

#### `backend/scraping/scheduler.py`
- `class ScrapingScheduler` :
  - `_queue: asyncio.Queue[ScrapeJob]`
  - `_running: bool`
  - `_pool: WorkerPool`
  - `async def start(self)` — démarre le pool et la boucle de consommation
  - `async def stop(self)` — arrête proprement
  - `async def enqueue(self, urls: list[str], source: str) -> int` — crée les jobs en DB, les ajoute à la queue, retourne le nombre ajouté
  - `async def _run_loop(self)` — consomme la queue, dispatch vers pool, gère retry et persistance du résultat
  - `async def get_status(self) -> dict` — queue size, workers actifs, jobs done/failed

### Critères de done — Phase 2

- [ ] `scrape()` sur 5 URLs réelles retourne des `RawLeadData` valides
- [ ] `extract_emails()` détecte correctement les emails sur 10 pages test
- [ ] `extract_phones()` extrait les téléphones en multi-formats
- [ ] Délais anti-ban effectifs (vérifiable dans les logs)
- [ ] Retry ×3 sur timeout fonctionne, erreurs loguées
- [ ] Pool de 4 workers en parallèle sans crash
- [ ] Jobs persistés en DB avec statuts corrects
- [ ] Tests unitaires `test_extractor.py` : ≥ 8 cas (emails, phones, company_name, social_links, tech detection)
- [ ] `ruff check scraping/` et `mypy scraping/` sans erreur

---

## Phase 3 — Analyse des Leads

**Objectif** : Transformer les `RawLeadData` scraping en leads qualifiés, enrichis, dédupliqués et persistés en DB.

**Durée estimée** : 1–2 jours  
**Dépendances** : Phase 1, Phase 2

### Fichiers à créer

#### `backend/analysis/models.py`
- `EnrichedLead` (dataclass) : tous les champs RawLeadData + quality_score, country, sector, tags: list[str], category_id: int | None, url_hash, is_duplicate: bool, rejection_reason: str | None

#### `backend/analysis/validator.py`
- `class ValidationResult` : is_valid: bool, errors: list[str]
- `def validate_lead(data: RawLeadData) -> ValidationResult` :
  - Vérifie : URL non vide, au moins 1 email valide OU company_name non vide
  - Vérifie format email (regex RFC 5322 simplifié)
  - Vérifie URL accessible (final_url non None)
  - Retourne erreurs détaillées si invalide

#### `backend/analysis/scorer.py`
Calcul du score qualité (0.0 à 10.0) :

| Critère | Points |
|---------|--------|
| Email principal valide | +3.0 |
| Téléphone détecté | +1.5 |
| Nom entreprise détecté | +1.0 |
| Adresse physique | +1.0 |
| ≥ 1 lien social | +0.5 |
| Meta description | +0.5 |
| ≥ 1 techno détectée | +0.5 |
| ≥ 2 emails | +0.5 |
| URL finale != URL initiale (pas de redirect 404) | +0.5 |
| Secteur détecté | +0.5 |

- `def score_lead(data: RawLeadData) -> float`
- `def get_score_breakdown(data: RawLeadData) -> dict[str, float]`

#### `backend/analysis/enricher.py`
Enrichissement interne (sans API externe) :
- `def infer_country(url: str, address: str | None) -> str | None` — depuis TLD (.fr → France, .de → Allemagne, etc.)
- `def infer_sector(company_name: str, url: str, meta: str | None) -> str | None` — mots-clés dans URL et description
- `def extract_primary_email(emails: list[str]) -> str | None` — préfère contact@, info@, hello@
- `def extract_primary_phone(phones: list[str]) -> str | None` — premier numéro normalisé

#### `backend/analysis/segmenter.py`
- `SECTOR_KEYWORDS: dict[str, list[str]]` — mapping secteur → mots-clés
- `AUTO_TAG_RULES: list[dict]` — règles de tagging automatique (ex: "ecommerce" si Shopify détecté)
- `def suggest_category_id(sector: str | None, db_categories: list[Category]) -> int | None`
- `def suggest_auto_tags(data: RawLeadData, enriched: EnrichedLead) -> list[str]`

#### `backend/analysis/deduplicator.py`
- `def compute_lead_hash(url: str) -> str` — SHA256 de l'URL normalisée (via normalizer)
- `async def is_duplicate(db: AsyncSession, url_hash: str) -> bool` — lookup DB
- `async def filter_duplicates(db: AsyncSession, leads: list[RawLeadData]) -> tuple[list[RawLeadData], int]` — retourne (non-doublons, nb doublons)

#### `backend/analysis/pipeline.py`
Orchestration RawLeadData → EnrichedLead → DB :
- `async def process_single(db: AsyncSession, raw: RawLeadData) -> EnrichedLead | None` :
  1. `validate_lead(raw)` → rejette si invalide
  2. `is_duplicate(db, hash)` → skip si doublon
  3. `score_lead(raw)` → quality_score
  4. `infer_country()` + `infer_sector()` → enrichissement
  5. `suggest_auto_tags()` + `suggest_category_id()` → segmentation
  6. Persistance via `lead_repo.create_lead()`
  7. Application des tags auto via `lead_repo.add_tag_to_lead()`
  8. Retourne EnrichedLead
- `async def process_batch(db: AsyncSession, raws: list[RawLeadData]) -> list[EnrichedLead]` — appelle process_single en parallèle (gather)

### Critères de done — Phase 3

- [ ] `validate_lead` rejette correctement : URL vide, email invalide, lead sans contenu
- [ ] `score_lead` retourne un float entre 0 et 10 sur 10 leads variés
- [ ] `is_duplicate` détecte les doublons via hash URL
- [ ] `process_batch` sur 20 RawLeadData → leads en DB avec score, country, sector, tags
- [ ] Tests unitaires `test_scorer.py` : ≥ 8 cas couvrant tous les critères
- [ ] Tests unitaires `test_validator.py` : ≥ 6 cas (valid, invalid email, missing fields)
- [ ] Tests unitaires `test_deduplicator.py` : ≥ 4 cas
- [ ] Couverture ≥ 90% sur scorer + validator
- [ ] `mypy analysis/` sans erreur

---

## Phase 4 — API FastAPI

**Objectif** : Exposer toutes les données et actions via une API REST documentée (Swagger) et un WebSocket pour les événements temps réel.

**Durée estimée** : 2–3 jours  
**Dépendances** : Phase 1, Phase 3

### Fichiers à créer

#### `backend/app/schemas/lead.py`
- `LeadBase` : champs communs (url, company_name, notes, status, category_id)
- `LeadCreate(LeadBase)` : champs requis pour création manuelle
- `LeadUpdate(LeadBase)` : tous les champs optionnels
- `LeadFilters` : score_min, score_max, sector, country, status, category_id, tag_ids, search (full-text), is_manual
- `LeadResponse` : tous les champs + tags: list[TagResponse] + category: CategoryResponse | None
- `LeadListResponse` : items: list[LeadResponse], total: int, page: int, pages: int

#### `backend/app/schemas/tag.py`
- `TagCreate` : name, color, description
- `TagUpdate` : tous optionnels
- `TagResponse` : id, name, slug, color, description, is_auto, created_at

#### `backend/app/schemas/category.py`
- `CategoryCreate` : name, parent_id, description, color, icon, order_index
- `CategoryUpdate` : tous optionnels + `new_parent_id`
- `CategoryResponse` : tous les champs + children: list["CategoryResponse"] (récursif)

#### `backend/app/schemas/campaign.py`
- `CampaignCreate` : name, subject, body_template, filter_query, scheduled_at
- `CampaignUpdate` : tous optionnels
- `CampaignResponse` : tous les champs + sends_count
- `SendResponse` : id, campaign_id, lead_id, email_address, status, sent_at, error_message

#### `backend/app/schemas/job.py`
- `JobCreate` : urls: list[str], source: str
- `JobResponse` : id, url, status, attempts, error_type, error_message, created_at, started_at, completed_at, lead_id
- `PipelineStatus` : is_running: bool, queue_size: int, workers_active: int, jobs_done_today: int, jobs_failed_today: int

#### `backend/app/api/leads.py`
Router `/leads` :
- `GET /` : liste paginée avec filtres (query params: page, size, score_min, score_max, sector, status, tag_ids, search)
- `POST /` : création manuelle d'un lead (is_manual=True)
- `GET /{id}` : détail lead avec tags et catégorie
- `PATCH /{id}` : mise à jour partielle
- `DELETE /{id}` : suppression (soft si contacts)
- `POST /{id}/tags/{tag_id}` : ajouter un tag
- `DELETE /{id}/tags/{tag_id}` : retirer un tag
- `GET /stats` : stats globales (total, by_status, by_sector, avg_score)

#### `backend/app/api/tags.py`
Router `/tags` :
- `GET /` : liste tous les tags (avec count leads)
- `POST /` : créer un tag
- `GET /{id}` : détail tag
- `PATCH /{id}` : mettre à jour
- `DELETE /{id}` : supprimer (désassociation des leads)

#### `backend/app/api/categories.py`
Router `/categories` :
- `GET /` : arborescence complète (récursive)
- `POST /` : créer une catégorie
- `GET /{id}` : détail avec enfants
- `PATCH /{id}` : mettre à jour (nom, description, parent_id pour déplacement)
- `DELETE /{id}` : supprimer (si aucun lead assigné)

#### `backend/app/api/campaigns.py`
Router `/campaigns` :
- `GET /` : liste des campagnes
- `POST /` : créer une campagne (statut initial 'draft')
- `GET /{id}` : détail + statistiques d'envoi
- `PATCH /{id}` : mettre à jour (tant que statut 'draft')
- `DELETE /{id}` : supprimer (si statut 'draft')
- `POST /{id}/start` : lancer la campagne (status → 'running')
- `POST /{id}/pause` : mettre en pause
- `GET /{id}/sends` : liste des envois individuels

#### `backend/app/api/pipeline.py`
Router `/pipeline` :
- `GET /status` : statut courant (PipelineStatus)
- `POST /start` : démarrer le scheduler
- `POST /stop` : arrêter le scheduler
- `POST /enqueue` : ajouter des URLs à scraper (body: JobCreate)
- `GET /jobs` : liste des jobs (filtrables par status, paginés)
- `POST /jobs/{id}/retry` : relancer un job échoué

#### `backend/app/api/websocket.py`
- `ws_manager = ConnectionManager()` — gestion des connexions actives
- `class ConnectionManager` : `connect()`, `disconnect()`, `broadcast(event: dict)`, `send_to(client_id, event: dict)`
- `@router.websocket("/ws/pipeline")` — événements pipeline (status, job.completed, job.failed, queue.size)
- `@router.websocket("/ws/logs")` — stream des logs applicatifs
- Events JSON : `{"type": "pipeline.job.completed", "data": {...}, "timestamp": "..."}`

#### `backend/services/pipeline_service.py`
- Singleton `_scheduler: ScrapingScheduler | None`
- `async def get_scheduler() -> ScrapingScheduler`
- `async def start_pipeline() -> None`
- `async def stop_pipeline() -> None`
- `async def enqueue_urls(urls: list[str], source: str, db: AsyncSession) -> int`
- `async def get_pipeline_status() -> PipelineStatus`

### Critères de done — Phase 4

- [ ] `GET /leads` avec filtres retourne la bonne pagination
- [ ] `POST /leads` crée un lead, visible en GET
- [ ] `GET /categories` retourne l'arborescence imbriquée
- [ ] `PATCH /categories/{id}` avec `parent_id` déplace la catégorie
- [ ] `POST /campaigns/{id}/start` change le statut de la campagne
- [ ] WebSocket `/ws/pipeline` reçoit des events lors d'un scraping test
- [ ] Swagger disponible sur `http://localhost:8000/docs`
- [ ] Tests d'intégration `test_api_leads.py` : CRUD complet + filtres (≥ 10 tests)
- [ ] Tests d'intégration `test_api_campaigns.py` : création + lancement (≥ 5 tests)
- [ ] `mypy app/` sans erreur

---

## Phase 5 — Système Email

**Objectif** : Implémenter le système d'envoi d'emails SMTP via ProtonMail avec templates Jinja2, gestion des campagnes, rate limiting et suivi des bounces.

**Durée estimée** : 2–3 jours  
**Dépendances** : Phase 1, Phase 4

### Fichiers à créer

#### `backend/email/models.py`
- `CampaignStatus` : Enum — DRAFT, SCHEDULED, RUNNING, PAUSED, DONE, ERROR
- `SendResult` : success: bool, sent_at: datetime | None, error: str | None
- `BounceRecord` : email: str, campaign_id: int, reason: str, received_at: datetime

#### `backend/email/config.py`
- `EmailConfig` (Pydantic BaseModel) : smtp_host, smtp_port, smtp_user, smtp_password, from_name, from_email
- `def get_email_config() -> EmailConfig` — lit depuis Settings

#### `backend/email/template.py`
Rendu Jinja2 des templates email :
- `class TemplateRenderer` :
  - `_env: jinja2.Environment`
  - `def render(self, template_str: str, context: dict) -> str` — retourne HTML rendu
  - `def render_subject(self, subject: str, context: dict) -> str`
  - `def preview(self, template_str: str, sample_lead: dict) -> str` — aperçu avec données exemple
- Variables disponibles : `{{company_name}}`, `{{primary_email}}`, `{{country}}`, `{{sector}}`, `{{score}}`

#### `backend/email/sender.py`
Envoi SMTP synchrone (dans un executor pour ne pas bloquer asyncio) :
- `class EmailSender` :
  - `_config: EmailConfig`
  - `def send_one(self, to: str, subject: str, body_html: str) -> SendResult` — smtplib SMTP_SSL ou STARTTLS
  - `async def send_one_async(self, to: str, subject: str, body_html: str) -> SendResult` — `asyncio.to_thread(self.send_one, ...)`
  - Construit le message via `email.mime.multipart.MIMEMultipart` + `MIMEText` (HTML + texte fallback)

#### `backend/email/rate_limiter.py`
- `class RateLimiter` :
  - `_max_per_hour: int`
  - `_sent_timestamps: list[datetime]` (deque)
  - `async def acquire(self) -> None` — attend si quota dépassé
  - `def get_current_rate(self) -> int` — emails envoyés dans la dernière heure
  - `def reset(self) -> None`

#### `backend/email/bounce_handler.py`
- `class BounceHandler` :
  - `async def record_bounce(self, db: AsyncSession, send_id: int, reason: str) -> None`
  - `async def get_bounced_emails(self, db: AsyncSession) -> list[str]`
  - `async def is_bounced(self, db: AsyncSession, email: str) -> bool`

#### `backend/email/campaign.py`
Orchestration complète d'une campagne :
- `class CampaignRunner` :
  - `async def run(self, db: AsyncSession, campaign_id: int) -> None` :
    1. Charge la campagne et ses filtres
    2. Résout la liste des leads ciblés via `lead_repo`
    3. Crée les `EmailSend` en DB (statut 'pending')
    4. Pour chaque send : rate_limiter.acquire(), render template, send_one_async(), update_send_status()
    5. Met à jour les compteurs de la campagne
    6. Émet events WebSocket `campaign.progress`
  - `async def pause(self, campaign_id: int) -> None`
  - `async def resume(self, campaign_id: int) -> None`
  - `_is_paused: dict[int, bool]`

#### `backend/email/scheduler.py`
- `class EmailScheduler` :
  - Vérifie toutes les minutes les campagnes avec `status='scheduled'` et `scheduled_at <= now`
  - Lance `CampaignRunner.run()` pour chaque campagne prête
  - `async def start(self) -> None`
  - `async def stop(self) -> None`

### Critères de done — Phase 5

- [ ] Un email de test envoyé et reçu via ProtonMail SMTP
- [ ] `TemplateRenderer.render()` substitue correctement les variables `{{company_name}}`
- [ ] `RateLimiter` bloque si > N emails/heure (testable avec mock)
- [ ] `CampaignRunner.run()` envoie sur une campagne de 3 leads test
- [ ] Bounces enregistrés en DB et email blacklisté pour futures campagnes
- [ ] Tests `test_template.py` : ≥ 6 cas (variables manquantes, HTML, XSS neutralisé)
- [ ] Tests sender avec mock SMTP : envoi OK + erreur connexion gérée
- [ ] `mypy email/` sans erreur

---

## Phase 6 — Frontend — Pages de Base

**Objectif** : Implémenter le layout global, le dashboard, la liste des leads avec filtres, le détail d'un lead, et l'ajout manuel. Port 26000, connexion réelle à l'API via proxy.

**Durée estimée** : 3–4 jours  
**Dépendances** : Phase 4 (API opérationnelle)

### Fichiers à créer

#### `frontend/lib/types.ts`
Interfaces TypeScript pour tous les objets API :
- `Lead` : tous les champs + `tags: Tag[]` + `category: Category | null`
- `Tag` : id, name, slug, color, description, is_auto
- `Category` : id, name, slug, parent_id, children: Category[], color, icon
- `EmailCampaign` : tous les champs
- `ScrapeJob` : tous les champs
- `PipelineStatus` : is_running, queue_size, workers_active, jobs_done_today, jobs_failed_today
- `PaginatedResponse<T>` : items: T[], total: int, page: int, pages: int
- `ApiError` : message: string, detail: string | null

#### `frontend/lib/api.ts`
Client HTTP centralisé :
- `async function apiFetch<T>(path: string, options?: RequestInit): Promise<T>` — fetch vers `/api/` + gestion erreurs HTTP
- `const leadsApi` : objet avec `list(filters)`, `get(id)`, `create(data)`, `update(id, data)`, `delete(id)`, `addTag(id, tagId)`, `removeTag(id, tagId)`, `stats()`
- `const tagsApi` : `list()`, `create(data)`, `update(id, data)`, `delete(id)`
- `const categoriesApi` : `tree()`, `create(data)`, `update(id, data)`, `delete(id)`
- `const campaignsApi` : `list()`, `get(id)`, `create(data)`, `start(id)`, `pause(id)`
- `const pipelineApi` : `status()`, `start()`, `stop()`, `enqueue(urls, source)`, `jobs(filters)`

#### `frontend/lib/utils.ts`
- `function cn(...classes: string[]): string` — classnames merger (clsx-like)
- `function formatDate(date: string | Date): string` — format lisible
- `function formatScore(score: number): string` — "8.5/10"
- `function getStatusColor(status: string): string` — retourne une classe Tailwind
- `function truncate(text: string, maxLen: number): string`

#### Proxy routes `frontend/app/api/[...path]/route.ts`
Pattern identique pour leads, tags, categories, campaigns, pipeline :
```typescript
// frontend/app/api/leads/[...path]/route.ts
export async function GET(req: Request, { params }: { params: { path: string[] } }) {
  const url = `${process.env.BACKEND_URL}/leads/${params.path.join("/")}${...search}`;
  const res = await fetch(url, { headers: req.headers });
  return new Response(res.body, { status: res.status, headers: ... });
}
// Idem POST, PATCH, DELETE
```

#### `frontend/components/layout/Sidebar.tsx`
- Navigation : Dashboard, Leads, Tags, Catégories, Campagnes, Pipeline
- `NavLink` actif avec highlight Tailwind
- Bouton collapse sidebar (state local)

#### `frontend/components/layout/Header.tsx`
- Logo LeadsQG + titre de la page courante
- Indicateur pipeline statut (point vert/rouge)
- Bouton "Ajouter un lead"

#### `frontend/app/layout.tsx`
- `<html>` + `<body>` avec font Inter
- `<AppShell>` : Sidebar + Header + `<main>{children}</main>`
- Import globals.css + SWR Provider

#### `frontend/app/page.tsx` — Dashboard
Widgets (Server Component shell + Client Components) :
- `StatsWidget` : total leads, leads aujourd'hui, score moyen, taux de contact
- `QueueGauge` : jauge queue pipeline (SWR polling /api/pipeline/status toutes les 5s)
- `LiveFeed` : derniers leads ajoutés (WebSocket + SWR)
- `SectorChart` : répartition par secteur (data statique rafraîchie toutes les 30s)

#### `frontend/hooks/useLeads.ts`
- `function useLeads(filters: LeadFilters): { leads: Lead[], total: int, isLoading: bool, error: any, mutate: () => void }`
- Utilise SWR avec clé basée sur les filtres sérialisés

#### `frontend/hooks/useWebSocket.ts`
- `function useWebSocket(path: string): { lastEvent: WebSocketEvent | null, isConnected: bool }`
- Connexion native `new WebSocket(...)` vers `ws://localhost:26000/api/ws/pipeline`
- Reconnexion auto sur disconnect (backoff exponentiel)

#### `frontend/app/leads/page.tsx` — Liste Leads
- `LeadsTable` : colonnes company_name, primary_email, sector, country, quality_score, status, tags, actions
- `LeadFilters` : search text, score range (slider), sector (select), status (multi-select), tags (multi-select)
- Pagination avec `Pagination` component
- Actions : voir détail, changer statut, supprimer

#### `frontend/app/leads/[id]/page.tsx` — Détail Lead
Sections :
- Infos principales (company, emails, phones, address, country)
- Score qualité avec `ScoreGauge`
- Tags (badges cliquables, ajout/suppression inline)
- Catégorie assignée
- Historique des campagnes reçues
- Notes (textarea éditable)
- Actions : éditer, supprimer, changer statut

#### `frontend/app/leads/new/page.tsx` — Ajout Manuel
- `LeadForm` : champs url (required), company_name, primary_email, primary_phone, address, notes, category_id (select), tags (multi-select)
- Submit → POST /api/leads → redirect vers /leads/[id]
- Validation client (zod-like via types TypeScript)

### Critères de done — Phase 6

- [ ] Dashboard affiche des données réelles (non mockées)
- [ ] Indicateur pipeline se met à jour toutes les 5 secondes
- [ ] Liste leads filtrée par score, statut, secteur → résultats corrects
- [ ] Pagination fonctionne (page 2, 3...)
- [ ] Détail lead affiche tous les champs
- [ ] Ajout manuel crée bien un lead en DB, redirect vers /leads/[id]
- [ ] WebSocket reçoit des events lors d'un job de scraping
- [ ] `bun run build` et `bun run lint` — 0 erreur
- [ ] `tsc --noEmit` — 0 erreur TypeScript

---

## Phase 7 — Frontend — Features Avancées

**Objectif** : Implémenter la gestion des tags, l'arborescence des catégories avec drag-and-drop, les campagnes email, et le monitoring pipeline.

**Durée estimée** : 3–4 jours  
**Dépendances** : Phase 6

### Fichiers à créer

#### `frontend/hooks/useTags.ts`
- `function useTags(): { tags: Tag[], isLoading: bool, createTag: (data) => Promise<Tag>, updateTag: (id, data) => Promise<Tag>, deleteTag: (id) => Promise<void> }`
- Optimistic updates via SWR mutate

#### `frontend/hooks/useCategories.ts`
- `function useCategories(): { tree: Category[], isLoading: bool, createCategory, updateCategory, deleteCategory, moveCategory }`

#### `frontend/hooks/useCampaigns.ts`
- `function useCampaigns(): { campaigns: Campaign[], isLoading: bool, createCampaign, startCampaign, pauseCampaign }`

#### `frontend/hooks/usePipeline.ts`
- `function usePipeline(): { status: PipelineStatus, jobs: ScrapeJob[], isLoading: bool, startPipeline, stopPipeline, enqueueUrls, retryJob }`

#### `frontend/app/tags/page.tsx`
- `TagsList` : tableau des tags avec couleur, nombre de leads, actions CRUD
- `TagForm` (Dialog) : créer/éditer tag avec color picker
- Confirmation suppression (Dialog)

#### `frontend/components/tags/TagBadge.tsx`
- `interface TagBadgeProps { tag: Tag; onRemove?: () => void; size?: "sm" | "md" }`
- Badge coloré avec `×` si `onRemove` fourni

#### `frontend/components/categories/CategoryTree.tsx`
- Rendu récursif de l'arborescence
- Drag-and-drop avec `@dnd-kit/core` (ou HTML5 drag API en fallback MVP)
- Drop zone visible au survol
- `onMove(categoryId: number, newParentId: number | null): void`

#### `frontend/components/categories/CategoryNode.tsx`
- `interface CategoryNodeProps { category: Category; depth: number; onEdit, onDelete, onAdd }`
- Icône Lucide selon `category.icon`
- Indentation visuelle proportionnelle au depth
- Actions inline : modifier, supprimer, ajouter sous-catégorie

#### `frontend/app/categories/page.tsx`
- `CategoryTree` rendu complet
- Bouton "Ajouter une catégorie racine"
- `CategoryForm` (Dialog) : nom, parent (select), couleur, icône

#### `frontend/components/campaigns/CampaignsList.tsx`
- Tableau : nom, statut, destinataires, envoyés, taux d'erreur, actions
- `StatusBadge` coloré selon statut (draft=gris, running=bleu, done=vert, error=rouge)

#### `frontend/components/campaigns/TemplateEditor.tsx`
- Textarea pour le template HTML/texte
- Panneau aperçu live (rendu dans une iframe sandbox ou div sécurisée)
- Liste des variables disponibles (chips cliquables pour insérer)

#### `frontend/app/campaigns/page.tsx`
- `CampaignsList` + bouton "Nouvelle campagne"

#### `frontend/app/campaigns/new/page.tsx`
- `CampaignForm` : nom, subject, body_template (TemplateEditor), filter_query (builder de filtres), scheduled_at
- Preview destinataires estimés (count via /api/leads avec filtres)

#### `frontend/app/campaigns/[id]/page.tsx`
- Détail campagne : stats (sent, errors, taux), timeline
- Tableau des sends individuels (email, statut, timestamp)
- Boutons Start / Pause / Relancer erreurs

#### `frontend/components/pipeline/PipelineStatus.tsx`
- Carte statut : running/stopped, workers actifs, queue size, jobs done/failed aujourd'hui
- Boutons Start/Stop pipeline
- Refresh automatique toutes les 3 secondes

#### `frontend/components/pipeline/LogViewer.tsx`
- Fenêtre scrollable de logs en temps réel (WebSocket /ws/logs)
- Auto-scroll vers le bas
- Filtre par niveau (INFO, WARNING, ERROR)
- Bouton pause/resume du scroll automatique

#### `frontend/components/pipeline/JobsTable.tsx`
- Tableau des jobs : URL, statut, tentatives, timestamp, lead_id si success
- Filtre par statut
- Bouton "Relancer" sur les jobs échoués
- Import CSV : input file → parse → POST /api/pipeline/enqueue

#### `frontend/app/pipeline/page.tsx`
- `PipelineStatus` + `LogViewer` + `JobsTable`
- Import CSV d'URLs en haut de page

### Critères de done — Phase 7

- [ ] CRUD tags complet depuis l'UI (créer, éditer couleur, supprimer)
- [ ] Arborescence catégories affichée correctement avec enfants imbriqués
- [ ] Déplacer une catégorie (drag-and-drop ou select parent) fonctionne en DB
- [ ] Ajouter/retirer un tag sur un lead depuis la page détail
- [ ] Créer une campagne, éditer le template avec aperçu live
- [ ] Lancer une campagne, voir les envois dans le tableau
- [ ] Import CSV d'URLs → jobs créés en DB → pipeline traite
- [ ] Logs pipeline affichés en temps réel via WebSocket
- [ ] `bun run build` et `tsc --noEmit` — 0 erreur

---

## Phase 8 — Polish, Docs & Exposition Réseau

**Objectif** : Finaliser la qualité du code, vérifier les règles (500 lignes, typage), compléter la documentation, configurer l'accès réseau (LAN + externe) sur le port 26000, et mettre en place une CI minimale.

**Durée estimée** : 2–3 jours  
**Dépendances** : Phases 0–7 complètes

### Tâches

#### Vérification règle 500 lignes
```bash
# Python — aucun fichier > 500 lignes
find backend -name "*.py" -exec wc -l {} + | awk '$1 > 500 {print "TOO LONG:", $0}'

# TypeScript — aucun fichier > 500 lignes
find frontend/app frontend/components frontend/hooks frontend/lib \
  \( -name "*.ts" -o -name "*.tsx" \) -exec wc -l {} + | awk '$1 > 500 {print "TOO LONG:", $0}'
```
→ Découper tout fichier dépassant la limite.

#### Qualité code final
```bash
cd backend && ruff check . && mypy app/ db/ scraping/ analysis/ email/ services/
cd frontend && bun run lint && bunx tsc --noEmit
```

#### Documentation `docs/api/`
Fichier `docs/api/README.md` :
- Liste de tous les endpoints avec méthode, path, description
- Lien vers Swagger : `http://localhost:8000/docs`
- Exemples de requêtes curl pour les endpoints principaux

#### Documentation `docs/db/schema.md`
- ERD textuel (relations entre tables)
- Description de chaque table avec colonnes clés
- Instructions migrations : `alembic revision --autogenerate -m "..."` puis `alembic upgrade head`

#### Documentation `docs/pipeline/README.md`
- Architecture pipeline avec flux de données
- Configuration via `.env` (SCRAPING_WORKERS, delays)
- Guide de débogage (logs, jobs échoués, relance)

#### Documentation `docs/email/README.md`
- Configuration ProtonMail SMTP
- Création et lancement d'une campagne pas-à-pas
- Rate limits et bonnes pratiques anti-spam

#### Exposition réseau port 26000

**`docs/deployment/network.md`** :
```markdown
## Accès LAN
Next.js écoute sur 0.0.0.0:26000 par défaut en dev.
Commande : `bun run dev` (port **26000** dans `package.json` frontend ; écoute `0.0.0.0`)
Accès LAN : http://[IP_LAN]:26000

## Accès externe (production)
Option 1 — Nginx reverse proxy :
  server {
    listen 80;
    server_name leadsqg.mondomaine.com;
    location / { proxy_pass http://127.0.0.1:26000; }
  }

Option 2 — Tunnel Cloudflare (sans ouvrir ports firewall) :
  cloudflared tunnel --url http://localhost:26000

## PM2 (gestion processus)
  pm2 start "uvicorn app.main:app --host 0.0.0.0 --port 8000" --name leadsqg-backend
  pm2 start "bun run start" --name leadsqg-frontend --cwd frontend
  pm2 save && pm2 startup
```

#### `next.config.ts` — écoute sur 0.0.0.0
```typescript
const nextConfig = {
  env: { BACKEND_URL: process.env.BACKEND_URL ?? "http://localhost:8000" },
  // Pour le build production : output: "standalone"
};
```

#### Vérification locale (équivalent CI — pas de workflow GitHub obligatoire dans ce dépôt)
```bash
# Racine : script combiné (voir scripts/run_verification_setters_closers.sh)
./scripts/run_verification_setters_closers.sh

# Ou manuellement
cd backend && pip install -e ".[dev]" && ruff check . && mypy app/ && pytest
cd frontend && bun install && bun run lint && bun run type-check && bun run build
```

*(CI GitHub Actions : exemple optionnel avec `oven-sh/setup-bun` + `bun install --frozen-lockfile` si vous réintroduisez un workflow.)*

#### Sauvegarde automatique DB
Fichier `backend/services/backup_service.py` :
- `async def backup_db(db_path: str, backup_dir: str) -> str` — copie du fichier SQLite vers `backups/leadsqg_YYYYMMDD_HHMMSS.db`
- `async def cleanup_old_backups(backup_dir: str, keep_last: int = 14) -> None`
- Schedulé toutes les 6h dans le lifespan FastAPI

### Critères de done — Phase 8

- [ ] Aucun fichier `.py` ou `.ts/.tsx` > 500 lignes
- [ ] `ruff check backend/` — 0 erreur
- [ ] `mypy backend/` — 0 erreur
- [ ] `bun run lint` — 0 erreur
- [ ] `tsc --noEmit` — 0 erreur
- [ ] `pytest --cov` — couverture globale ≥ 80% (≥ 90% sur scorer/validator)
- [ ] App accessible sur `http://[IP_LAN]:26000` depuis un autre appareil du réseau
- [ ] Docs `api/`, `db/`, `pipeline/`, `email/` créées et à jour
- [ ] Backup DB toutes les 6h fonctionnel (tester manuellement)
- [ ] `bun run build` production — 0 erreur

---

## Dépendances entre phases

```
Phase 0 (Setup)
    │
    ├──→ Phase 1 (Modèles DB)
    │         │
    │         ├──→ Phase 2 (Scraping)
    │         │         │
    │         │         └──→ Phase 3 (Analyse)
    │         │                    │
    │         └──────────────→ Phase 4 (API FastAPI)
    │                                │
    │                                └──→ Phase 5 (Système Email)
    │                                │
    │                                └──→ Phase 6 (Frontend Base)
    │                                              │
    │                                              └──→ Phase 7 (Frontend Avancé)
    │                                                             │
    └──────────────────────────────────────────────────────→ Phase 8 (Polish)
```

---

## Critères de done — MVP Complet

- [ ] Pipeline scraping tourne 24h sans intervention manuelle
- [ ] ≥ 1 500 leads générés en 24h de test
- [ ] Taux d'erreur scraping ≤ 5%
- [ ] API FastAPI : toutes les routes documentées sur Swagger
- [ ] Webapp accessible sur le port 26000 (LAN + externe via Nginx/Cloudflare)
- [ ] Filtres et recherche leads 100% fonctionnels
- [ ] Tags et catégories CRUD complet fonctionnel depuis l'UI
- [ ] Au moins 1 campagne email envoyée avec succès via ProtonMail
- [ ] Aucun fichier > 500 lignes
- [ ] `ruff check` et `mypy` passent sans erreur
- [ ] `bun run lint` et `tsc --noEmit` passent sans erreur
- [ ] Couverture tests ≥ 80% sur modules critiques
- [ ] Documentation complète dans `docs/`
- [ ] Backup automatique DB opérationnel

---

## Estimation de charge totale

| Phase | Durée | Complexité |
|-------|-------|-----------|
| 0 — Setup | 1–2 jours | Faible |
| 1 — Modèles DB | 1–2 jours | Moyenne |
| 2 — Scraping | 2–3 jours | Haute |
| 3 — Analyse | 1–2 jours | Moyenne |
| 4 — API FastAPI | 2–3 jours | Moyenne |
| 5 — Email | 2–3 jours | Haute |
| 6 — Frontend Base | 3–4 jours | Haute |
| 7 — Frontend Avancé | 3–4 jours | Haute |
| 8 — Polish & Docs | 2–3 jours | Faible |
| **Total** | **~17–26 jours** | |

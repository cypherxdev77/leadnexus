# 09 — Règles d'Or de Développement

> Fichier : `09-regles-dev.md`  
> Priorité : Critique — non négociables, à respecter sur toute la durée du projet

---

## Règle #1 : Max 500 lignes par fichier

**Règle** : aucun fichier de code (`.py`, `.ts`, `.tsx`) ne doit dépasser **500 lignes**.

**Pourquoi** :
- Force la modularité et la séparation des responsabilités
- Facilite la lecture, la review et le débogage
- Permet à un agent IA de lire le fichier entier en contexte

**Application** :
- Dès qu'un fichier approche 400 lignes, anticiper le découpage
- Le découpage doit respecter les frontières de responsabilité (pas de découpage arbitraire)
- Les fichiers de configuration (`.env`, `pyproject.toml`, `next.config.ts`) sont exemptés

**Vérification automatisée** :
```bash
# Python
ruff check --select E501 backend/  # (longueur de ligne, pas fichier — à compléter)
find backend -name "*.py" -exec wc -l {} + | awk '$1 > 500 {print}'

# TypeScript
find frontend/app frontend/components frontend/hooks frontend/lib \
  \( -name "*.ts" -o -name "*.tsx" \) -exec wc -l {} + | awk '$1 > 500 {print}'
```

---

## Règle #2 : 100% Modulaire

**Règle** : chaque fonctionnalité est dans son propre module. Zéro couplage fort entre modules.

**Principes** :
- Un module = un dossier avec ses propres `models.py`, logique, tests
- Les modules communiquent via des interfaces claires (dataclasses/Pydantic, pas d'imports circulaires)
- Un module ne doit pas importer directement depuis un autre module de niveau différent

**Exemple de respect** :
```
# ✅ Correct : scraping n'importe que les modèles de analysis
from analysis.models import EnrichedLead

# ❌ Interdit : scraping accède directement à la DB
from db.repositories.lead_repo import create_lead
# → Passer par un service : services.pipeline_service
```

---

## Règle #3 : Documentation à jour

**Règle** : chaque modification de code est accompagnée d'une mise à jour de la documentation correspondante.

**Organisation des docs** :
```
docs/
  README.md               # Index + guide de démarrage
  api/                    # Doc API (auto-générée par FastAPI + compléments)
  db/                     # ERD, description des tables, évolutions
  pipeline/               # Architecture pipeline, flux de données
  email/                  # Système email, configuration, limites
  deployment/             # Guide de déploiement pas-à-pas
```

**Convention de documentation du code** :
- Chaque doc de module doit indiquer les **numéros de lignes** des features documentées
- Format : `Voir backend/analysis/scorer.py lignes 45–89 — Calcul du score`
- Objectif : permettre de retrouver instantanément l'implémentation depuis la doc

**Template de section doc** :
```markdown
## Feature : [Nom de la feature]
**Fichier** : `backend/module/fichier.py` — lignes X à Y
**Description** : ...
**Usage** : ...
**Dépendances** : ...
**Dernière mise à jour** : YYYY-MM-DD
```

---

## Règle #4 : Typage strict partout

### Python
- `mypy` en mode strict (`--strict`)
- Toutes les fonctions ont des type hints sur les paramètres ET le retour
- Pas de `Any` sauf cas exceptionnel documenté
- Les données inter-modules utilisent des dataclasses ou Pydantic BaseModel

```python
# ✅ Correct
async def score_lead(lead: RawLeadData) -> float:
    ...

# ❌ Interdit
def score_lead(lead):
    ...
```

### TypeScript
- `"strict": true` dans `tsconfig.json`
- Pas de `any` (utiliser `unknown` si nécessaire)
- Tous les composants ont leurs props typées avec une interface
- Les réponses API ont des types définis dans `lib/types.ts`

```typescript
// ✅ Correct
interface LeadCardProps {
  lead: Lead;
  onSelect: (id: number) => void;
}

// ❌ Interdit
function LeadCard({ lead, onSelect }: any) { ... }
```

---

## Règle #5 : Gestion des erreurs explicite

**Python** :
- Pas de `except Exception: pass` silencieux
- Toute erreur non gérée est loguée avec contexte complet
- Les erreurs attendues (404, validation) ont leurs propres exceptions typées
- `logging` standard Python, pas de `print()`

**TypeScript** :
- `try/catch` sur tous les `await` dans les Server Actions et Route Handlers
- Les erreurs UI sont capturées par des Error Boundaries
- Pas de `.catch(console.error)` silencieux

---

## Conventions Python

### pyproject.toml (configuration centralisée)

```toml
[build-system]
requires = ["setuptools>=68"]
build-backend = "setuptools.backends.legacy:build"

[project]
name = "leadsqg-backend"
version = "0.1.0"
requires-python = ">=3.11"
dependencies = [
    "fastapi>=0.110",
    "uvicorn[standard]>=0.27",
    "sqlalchemy>=2.0",
    "alembic>=1.13",
    "playwright>=1.40",
    "pydantic-settings>=2.0",
    "aiofiles>=23.0",
]

[project.optional-dependencies]
dev = [
    "ruff>=0.3",
    "mypy>=1.8",
    "pytest>=8.0",
    "pytest-asyncio>=0.23",
    "httpx>=0.27",  # pour tester FastAPI
]

[tool.ruff]
line-length = 100
target-version = "py311"

[tool.ruff.lint]
select = ["E", "F", "W", "I", "N", "UP", "B", "C4", "SIM"]
ignore = []

[tool.mypy]
strict = true
python_version = "3.11"

[tool.pytest.ini_options]
asyncio_mode = "auto"
testpaths = ["tests"]
```

### Conventions de style Python
- **Imports** : stdlib → third-party → local (ruff gère l'ordre auto)
- **Longueur de ligne** : max 100 caractères
- **Docstrings** : Google style pour les fonctions publiques
- **Async** : `async/await` partout où possible (FastAPI est async)

---

## Conventions TypeScript

### tsconfig.json (strict)

```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitReturns": true,
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "ES2022"],
    "moduleResolution": "bundler",
    "paths": {
      "@/*": ["./*"]
    }
  }
}
```

### ESLint (`.eslintrc` ou `eslint.config.mjs`)
- Config de base : `eslint-config-next`
- Règles ajoutées : `no-console` (warning), `no-unused-vars` (error)

### Prettier (`.prettierrc`)
```json
{
  "semi": true,
  "singleQuote": false,
  "tabWidth": 2,
  "trailingComma": "all",
  "printWidth": 100
}
```

---

## Règle #6 : Secrets dans `.env` uniquement

- **Jamais** de credential en dur dans le code
- `.env` est gitignorné, `.env.example` est commité sans valeurs
- `pydantic-settings` lit le `.env` côté Python
- `process.env` (avec validation) côté Next.js

---

## Règle #7 : Tests avant merge

**Couverture minimale** :
- Module d'analyse (`scorer`, `validator`, `deduplicator`) : ≥ 90%
- Routes API (routes CRUD) : ≥ 80%
- Module email (`sender`, `template`) : ≥ 80%
- Frontend : tests sur les composants critiques (formulaires, filtres)

**Commandes** :
```bash
# Backend
cd backend && pytest --cov=. --cov-report=term-missing

# Frontend (si configuré)
cd frontend && bun run test
```

---

## Checklist développeur (avant chaque PR/commit)

- [ ] Aucun fichier > 500 lignes
- [ ] `ruff check backend/` sans erreur
- [ ] `mypy backend/` sans erreur
- [ ] `bun run lint` sans erreur
- [ ] Tests existants passent
- [ ] Documentation mise à jour si feature modifiée
- [ ] `.env.example` mis à jour si nouvelles variables ajoutées
- [ ] Pas de `print()` ou `console.log` laissé en production

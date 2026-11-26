# Benchmark charge — LeadNexus

Objectif : simuler **des dizaines à des centaines** d’utilisateurs avec surtout de la **lecture** (API + SQLite/PostgreSQL en `SELECT`).

## 1. Tests d’intégration (ASGI, sans réseau)

Fichier : `tests/integration/test_concurrent_load.py`

- ~**100 utilisateurs** seedés (setter / closer / setter_closer) + fiches classement de test pour alimenter les requêtes liste.
- Scénarios : vagues parallèles sur `/member/dashboard`, `/member/classement`, `/member/classement/counts`, `/auth/me`, et une **rafale 400 requêtes** (100 × 4 GET).

```bash
cd backend && PYTHONPATH=. .venv/bin/python -m pytest tests/integration/test_concurrent_load.py -v --tb=short
```

## 2. Locust (HTTP réel vers l’API)

Prérequis : générer des comptes + `bench_credentials.json` :

```bash
cd backend && PYTHONPATH=. .venv/bin/python tests/benchmark/seed_bench_users.py --n 100
```

Charge type **~100 utilisateurs simultanés**, montée progressive (ajuster `-u`, `-r`, `--run-time`) :

```bash
cd backend && .venv/bin/locust -f tests/benchmark/locustfile.py \
  --headless -u 100 -r 10 --run-time 120s --host http://127.0.0.1:8000 \
  --html tests/benchmark/report.html
```

Les tâches Locust sont centrées sur des **GET** (classement, counts, dashboard, `/auth/me`) après `POST /auth/login`. Pas d’écriture métier aléatoire sur le pool (évite de polluer la DB pendant le bench).

## 3. Interprétation

- **SQLite** (dev) : un seul fichier ; beaucoup de lectures parallèles restent utiles pour stresser l’app et le pool SQLAlchemy.
- **PostgreSQL** (prod) : même bench avec `--host` pointant sur l’API derrière Nginx ; surveiller `max_connections`, latence p95, CPU.

Voir aussi `STATE.md` (section charge / qualité) et `docs/database/README.md` pour le pool PG.

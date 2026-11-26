# 504 Gateway Timeout — diagnostic (LeadNexus)

## Ce que ça signifie

Le navigateur affiche **504** quand le **reverse proxy** (souvent **Nginx**) a fermé la connexion vers l’application **avant** d’avoir reçu une réponse complète.

Chaîne typique en prod :

`Navigateur → HTTPS (Nginx) → Next.js (ex. port 26000) → fetch interne → FastAPI (ex. port 8000)`

- Le **défaut Nginx** pour `proxy_read_timeout` est **60 secondes**. Si Next ou l’API mettent plus de 60 s (base lente, verrou SQLite, surcharge), Nginx renvoie **504** sur `/`, y compris pour les pages qui chargent `/api/...` via le proxy Next.
- Un **504 sur toutes les routes API en même temps** indique souvent : API injoignable, **bloquée** (verrou DB), ou proxy trop court — pas un bug d’un seul endpoint.

## Vérifications rapides (sur le serveur)

1. **API directe** (sans passer par Next) :
   ```bash
   curl -sS -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8000/health
   ```
   Attendu : `200`. Si timeout ou erreur → regarder les logs **uvicorn** / service systemd / Docker.

2. **Via Next** (comme le navigateur) :
   ```bash
   curl -sS -o /dev/null -w "%{http_code}\n" -H "Host: leadnexus.fr" http://127.0.0.1:26000/api/health
   ```
   (Adapter host/port selon `start.sh` / `.env`.)

3. **Logs** :
   - Nginx : `/var/log/nginx/error.log` (souvent *upstream timed out*).
   - Backend : traces SQLAlchemy / erreurs SQLite `database is locked`.

4. **Redémarrage contrôlé** (après investigation) : `uvicorn`, puis `next start` si besoin.

## Causes fréquentes

| Cause | Piste |
|--------|--------|
| **Nginx** | `proxy_read_timeout` trop bas sur `location /` — voir [`deploy/nginx-leadnexus.example.conf`](../../deploy/nginx-leadnexus.example.conf) (ex. 300s). Recharger `nginx -t && systemctl reload nginx`. |
| **SQLite en charge** | Un seul fichier, verrous ; beaucoup de requêtes parallèles → attentes → dépassement du timeout. **PostgreSQL** en prod est recommandé (`docs/database/`). |
| **Pool / connexions** | Postgres : `max_connections` / pool SQLAlchemy saturé — logs backend. |
| **Ressources** | CPU/RAM/disque plein → l’API ne répond pas à temps. |

## Après modification Nginx

```bash
sudo nginx -t && sudo systemctl reload nginx
```

## Référence config

Exemple à jour : [`deploy/nginx-leadnexus.example.conf`](../../deploy/nginx-leadnexus.example.conf).

## Dev : `curl` sur `/health` bloque sans réponse

Ce n’est pas un **504** Nginx : c’est souvent **uvicorn en `--reload`** qui a déclenché un redémarrage (fichier modifié sous `backend/tests/`, bench Locust, etc.). Pendant l’arrêt, uvicorn peut rester sur *Waiting for connections to close* tant que des **connexions longues** (ex. **SSE** `/member/events`) sont ouvertes ; le worker ne sert plus correctement les nouvelles requêtes, dont `/health`.

**Pistes :** relancer le backend sans modifier des fichiers sous `tests/` ; utiliser `./start.sh` (reload avec `--reload-exclude tests/**`) ; fermer les onglets qui tiennent le flux SSE ; en dernier recours `kill` du processus uvicorn puis redémarrage.

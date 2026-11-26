# WebSocket, synchronisation espace membre et Nginx

Ce document décrit les canaux **WebSocket** du backend LeadNexus, la **stratégie de synchronisation** des données côté navigateur (y compris entre postes), et le **rôle obligatoire de Nginx** (ou équivalent) en production pour que les connexions passent correctement.

## Pourquoi deux chemins réseau ?

| Flux | Chemin typique | Rôle |
|------|----------------|------|
| **API REST** | `https://<domaine>/api/...` | Le frontend Next.js proxifie vers FastAPI via `BACKEND_URL` (souvent `http://127.0.0.1:8000`). Le navigateur ne parle qu’au même hôte que la page. |
| **WebSocket** | `wss://<domaine>/ws/...` | Connexion **directe du navigateur vers l’URL publique** ; la requête d’upgrade HTTP doit être routée vers **uvicorn** (port 8000), pas vers le serveur Next.js (port frontend). |

Sans règle Nginx dédiée pour `/ws/`, les WebSockets ne rejoignent pas FastAPI : la sync temps réel entre machines ne fonctionne pas.

## Endpoints WebSocket (FastAPI)

Tous sont montés sur le même router que l’API (racine `/` côté uvicorn).

| Chemin | Public | Gestionnaire | Usage |
|--------|--------|----------------|--------|
| `/ws/pipeline` | Oui (non authentifié) | `ws_manager` | Événements pipeline + tâches associées au même bus que les logs. |
| `/ws/logs` | Oui | `ws_manager` | Diffusion des logs applicatifs (`leadsqg`) vers les clients connectés (ex. page Pipeline). |
| `/ws/member` | Membres workspace uniquement | `member_workspace_manager` | **Sync globale** : après une mutation (classement, lead, RDV, tag…), le serveur envoie un message à tous les clients connectés. |

Implémentation : [`backend/app/api/websocket.py`](../../backend/app/api/websocket.py).

### Authentification `/ws/member`

Le navigateur ne peut pas envoyer d’en-tête `Authorization` sur un `WebSocket` de façon standard. Le token JWT est donc passé en **query string** :

```text
wss://leadnexus.fr/ws/member?token=<JWT>
```

Côté serveur : validation du JWT, chargement de l’utilisateur, contrôle du rôle avec `is_workspace_non_admin` (setter, closer, ou membre historique — pas l’admin seul). En cas d’échec, la connexion est fermée (code `1008`).

### Format des messages

- **Keepalive** (toutes les ~25 s, sous le timeout Nginx 60 s) : `{"type":"ping"}` — le client l’ignore.
- **Événement métier membre** :
  ```json
  {
    "type": "member_workspace",
    "data": { "reason": "classement" },
    "timestamp": "2026-03-29T12:00:00+00:00"
  }
  ```
  Les valeurs possibles pour `reason` incluent notamment : `classement`, `lead`, `appointment`, `tag` (voir [`backend/services/member_workspace_broadcast.py`](../../backend/services/member_workspace_broadcast.py) et les appels depuis les routes API).

Les clients **ne reçoivent pas** de données personnelles dans ce message : ils déclenchent seulement une **revalidation des caches** (SWR).

### Émission côté serveur

Après succès des mutations concernées, le backend appelle `broadcast_member_workspace(reason)`. Les erreurs de diffusion sont journalisées mais **ne font pas échouer** la réponse HTTP.

## Synchronisation côté client (couches complémentaires)

Le fichier [`frontend/lib/member-workspace-revalidate.ts`](../../frontend/lib/member-workspace-revalidate.ts) centralise la logique.

1. **Action locale** — `revalidateMemberWorkspace()` : invalide les clés SWR de l’espace membre, écrit une clé dans `localStorage` (`MEMBER_WORKSPACE_BUMP_KEY`) et émet l’événement `member-workspace-updated` pour les composants qui écoutent.
2. **Autres onglets (même navigateur)** — événement `storage` : un autre onglet voit le bump et appelle `runMemberWorkspaceMutations` **sans** réécrire `localStorage` (évite les boucles).
3. **Autres postes / onglet non concerné par le storage** — **SSE** `GET /api/member/events` (voir [`useMemberWorkspaceSSE`](../../frontend/hooks/useMemberWorkspaceSSE.ts)) : à réception d’un événement `member_workspace`, revalidation SWR + `member-workspace-updated`, **sans** bump `localStorage`. Le WebSocket `/ws/member` existe toujours côté backend ; le client espace membre s’appuie surtout sur le flux SSE.

En complément, certains hooks utilisent un **polling** léger (ex. compteurs classement) pour résister aux déconnexions réseau ponctuelles.

## Configuration Nginx (production)

### Principe

- `location /` → **Next.js** (`127.0.0.1:26000` ou selon votre `start.sh`).
- `location /ws/` → **FastAPI / uvicorn** (`127.0.0.1:8000`).

Il faut impérativement :

- `proxy_http_version 1.1`
- `Upgrade` et `Connection "upgrade"` pour la poignée de main WebSocket
- Un `proxy_read_timeout` suffisant pour les connexions longues (ex. 86400 s)

### Exemple versionné

Un fichier complet est fourni à la racine du dépôt : [`deploy/nginx-leadnexus.example.conf`](../../deploy/nginx-leadnexus.example.conf). À copier/adapter (certificats, `server_name`, ports locaux).

Extrait minimal pour `/ws/` :

```nginx
location /ws/ {
    proxy_pass http://127.0.0.1:8000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 86400;
}
```

**Ne pas** envoyer `/ws/` vers l’upstream Next.js : le serveur frontend ne doit pas terminer les WebSockets FastAPI.

### HTTPS

En production, le navigateur utilise **`wss://`** (TLS). Le certificat SSL termine sur Nginx ; la connexion interne vers uvicorn reste en `http://127.0.0.1:8000` (loopback).

## Variables d’environnement frontend

| Variable | Rôle |
|----------|------|
| `NEXT_PUBLIC_WS_URL` | **Origine seule** (sans chemin), utilisée pour construire `wss://<hôte>/ws/member` et `/ws/logs`. Ex. dev : `ws://localhost:8000` ; prod : `wss://leadnexus.fr`. |
| `BACKEND_URL` | Réservé au **serveur Next** pour le proxy `/api/*` — ne remplace pas `NEXT_PUBLIC_WS_URL` pour les WebSockets. |

Les valeurs de production sont documentées dans [`frontend/.env.production`](../../frontend/.env.production) et appliquées par [`start.sh`](../../start.sh) en mode `prod`.

## Dépannage rapide

| Symptôme | Piste |
|----------|--------|
| WS ne se connecte qu’en local | Vérifier `NEXT_PUBLIC_WS_URL` au **build** ; en prod, doit être l’hôte public en `wss://`. |
| 502 / connexion refusée sur `/ws/` | Nginx ne route pas vers le bon port ; vérifier `proxy_pass` vers uvicorn. |
| Connexion qui tombe après ~60 s | Augmenter `proxy_read_timeout` côté Nginx ; le serveur envoie déjà un ping avant 60 s. |
| `/ws/member` se ferme tout de suite | Token absent ou invalide, ou utilisateur non autorisé (ex. admin seul). |

## Fichiers utiles

- Backend WebSocket : [`backend/app/api/websocket.py`](../../backend/app/api/websocket.py)
- Broadcast membre : [`backend/services/member_workspace_broadcast.py`](../../backend/services/member_workspace_broadcast.py)
- Client sync : [`frontend/lib/member-workspace-revalidate.ts`](../../frontend/lib/member-workspace-revalidate.ts), [`frontend/hooks/useMemberWorkspaceWebSocket.ts`](../../frontend/hooks/useMemberWorkspaceWebSocket.ts)
- Exemple Nginx : [`deploy/nginx-leadnexus.example.conf`](../../deploy/nginx-leadnexus.example.conf)

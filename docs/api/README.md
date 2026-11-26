# API Reference — LeadsQG

> Backend FastAPI disponible sur `http://localhost:8000`  
> Documentation Swagger interactive : `http://localhost:8000/docs`  
> Documentation ReDoc : `http://localhost:8000/redoc`

## Endpoints

### Health
| Méthode | Path | Description |
|---------|------|-------------|
| GET | `/health` | Vérifie que le backend est opérationnel |

### Auth — `/auth`
| Méthode | Path | Description |
|---------|------|-------------|
| POST | `/auth/login` | Connexion — renvoie `access_token` + profil utilisateur |
| GET | `/auth/me` | Profil utilisateur (JWT requis) |
| POST | `/auth/refresh` | Nouveau JWT tant que l’ancien est encore valide (session glissante côté client) |
| PATCH | `/auth/me` | Mise à jour profil / mot de passe |

### Leads — `/leads`
| Méthode | Path | Description |
|---------|------|-------------|
| GET | `/leads` | Liste paginée avec filtres (search, sector, country, status, score_min/max, category_id, is_manual) |
| POST | `/leads` | Création manuelle d'un lead |
| GET | `/leads/stats` | Statistiques globales (total, avg_score, with_email, contact_rate) |
| GET | `/leads/{id}` | Détail d'un lead avec tags et catégorie |
| PATCH | `/leads/{id}` | Mise à jour partielle |
| DELETE | `/leads/{id}` | Suppression |
| POST | `/leads/{id}/tags/{tag_id}` | Ajouter un tag à un lead |
| DELETE | `/leads/{id}/tags/{tag_id}` | Retirer un tag d'un lead |

### Tags — `/tags`
| Méthode | Path | Description |
|---------|------|-------------|
| GET | `/tags` | Liste tous les tags avec compteur de leads |
| POST | `/tags` | Créer un tag |
| PATCH | `/tags/{id}` | Modifier un tag |
| DELETE | `/tags/{id}` | Supprimer un tag |

### Catégories — `/categories`
| Méthode | Path | Description |
|---------|------|-------------|
| GET | `/categories` | Arborescence complète (récursive) |
| POST | `/categories` | Créer une catégorie |
| GET | `/categories/{id}` | Détail avec enfants |
| PATCH | `/categories/{id}` | Modifier (+ parent_id pour déplacer) |
| DELETE | `/categories/{id}` | Supprimer |

### Campagnes — `/campaigns`
| Méthode | Path | Description |
|---------|------|-------------|
| GET | `/campaigns` | Liste des campagnes |
| POST | `/campaigns` | Créer une campagne (statut initial: draft) |
| GET | `/campaigns/{id}` | Détail + stats envois |
| PATCH | `/campaigns/{id}` | Modifier (si draft/paused) |
| DELETE | `/campaigns/{id}` | Supprimer (si draft) |
| POST | `/campaigns/{id}/start` | Lancer la campagne |
| POST | `/campaigns/{id}/pause` | Mettre en pause |
| GET | `/campaigns/{id}/sends` | Liste des envois individuels |

### Pipeline — `/pipeline`
| Méthode | Path | Description |
|---------|------|-------------|
| GET | `/pipeline/status` | Statut courant (is_running, queue_size, workers, counts) |
| POST | `/pipeline/start` | Démarrer le scheduler |
| POST | `/pipeline/stop` | Arrêter le scheduler |
| POST | `/pipeline/enqueue` | Ajouter des URLs à scraper |
| GET | `/pipeline/jobs` | Liste des jobs (filtrable par status, paginé) |
| POST | `/pipeline/jobs/{id}/retry` | Relancer un job échoué |

### WebSocket
| URL | Description |
|-----|-------------|
| `ws://localhost:8000/ws/pipeline` | Events temps réel pipeline (job.completed, job.failed, queue.size) |
| `ws://localhost:8000/ws/logs` | Stream logs applicatifs |

## Exemples curl

```bash
# Lister les leads avec filtre secteur
curl "http://localhost:8000/leads?sector=restauration&score_min=5&size=20"

# Créer un lead manuellement
curl -X POST "http://localhost:8000/leads" \
  -H "Content-Type: application/json" \
  -d '{"url": "https://exemple.fr", "company_name": "Exemple SARL", "primary_email": "contact@exemple.fr"}'

# Créer un tag
curl -X POST "http://localhost:8000/tags" \
  -H "Content-Type: application/json" \
  -d '{"name": "ecommerce", "color": "#6366f1"}'

# Démarrer le pipeline
curl -X POST "http://localhost:8000/pipeline/start"

# Ajouter des URLs à scraper
curl -X POST "http://localhost:8000/pipeline/enqueue" \
  -H "Content-Type: application/json" \
  -d '{"urls": ["https://site1.fr", "https://site2.fr"], "source": "manual"}'
```

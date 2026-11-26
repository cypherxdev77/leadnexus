# 01 — Objectifs & KPIs

> Fichier : `01-objectifs-kpi.md`  
> Priorité : Critique — définit le cadre de succès du projet

---

## Objectif principal

Construire un **QG de génération de leads B2B** entièrement automatisé, capable de détecter, qualifier et gérer des prospects à grande échelle, avec une interface web intuitive pour piloter l'ensemble du cycle de vie des leads.

---

## KPIs cibles (MVP)

### Volume de traitement
| Métrique | Cible MVP | Cible V2 |
|----------|-----------|----------|
| Sites scrapés/jour | 3 000–4 000 | 8 000–10 000 |
| Leads générés/jour | 1 500+ | 3 000+ |
| Taux de conversion scrape→lead | ≥ 40% | ≥ 45% |
| Taux d'erreur scraping | ≤ 5% | ≤ 2% |

### Qualité des leads
| Métrique | Cible |
|----------|-------|
| Leads avec email valide | ≥ 85% |
| Leads avec score qualité ≥ 7/10 | ≥ 60% |
| Leads avec numéro de téléphone | ≥ 40% |
| Leads avec réseaux sociaux liés | ≥ 50% |
| Doublons en DB | ≤ 1% |

### Performance système
| Métrique | Cible |
|----------|-------|
| Temps moyen de scraping d'un site | ≤ 8 secondes |
| Temps de traitement analyse/lead | ≤ 2 secondes |
| Disponibilité webapp | ≥ 99.5% |
| Latence API (p95) | ≤ 300ms |
| Temps de démarrage cold | ≤ 30 secondes |

### Emails
| Métrique | Cible |
|----------|-------|
| Taux de délivrabilité | ≥ 95% |
| Taux d'ouverture (objectif) | ≥ 25% |
| Rate limit respecté ProtonMail | 100% |

---

## Métriques de succès (critères de done MVP)

1. **Scraping automatique** : le pipeline tourne sans intervention humaine 24h/7j
2. **1 500 leads/jour** : mesurable via le dashboard, avec date d'ingestion horodatée
3. **Zéro perte de données** : toute erreur de scraping est loguée et reprise automatiquement
4. **Dashboard opérationnel** : accessible depuis LAN et depuis l'extérieur sur le port 26000
5. **Emails fonctionnels** : campagnes massives envoyées via ProtonMail SMTP sans erreur
6. **Recherche & filtres** : retrouver n'importe quel lead en moins de 3 clics

---

## Objectifs secondaires (post-MVP)

- **Scoring avancé** : modèle ML léger pour affiner le score qualité des leads
- **Déduplication intelligente** : détection de leads similaires (même entreprise, URL différente)
- **Export CSV/Excel** : export filtré des leads pour usage externe
- **Intégration CRM** : connecteurs vers HubSpot, Notion, Airtable (webhooks)
- **Alertes temps réel** : notification si le pipeline tombe ou si un quota est atteint
- **Multi-utilisateurs** : gestion de rôles (admin / opérateur / lecture seule)

---

## Anti-objectifs (hors scope MVP)

- Pas de gestion multi-tenant (1 utilisateur pour le MVP)
- Pas d'authentification complexe (auth simple token/session suffit pour MVP)
- Pas de déploiement cloud (machine locale / serveur dédié)
- Pas de scraping de réseaux sociaux (risque légal + ToS)
- Pas d'IA générative pour rédiger les emails (templates manuels)

---

## Risques identifiés

| Risque | Probabilité | Impact | Mitigation |
|--------|-------------|--------|------------|
| Blocage IP par les sites cibles | Haute | Élevé | Rotation proxys, délais aléatoires, user-agent rotation |
| Changements DOM des sites scrapés | Moyenne | Moyen | Sélecteurs robustes, fallback heuristique |
| Limitation SMTP ProtonMail | Moyenne | Élevé | Rate limiting strict, file d'attente Celery |
| Qualité données insuffisante | Faible | Élevé | Pipeline validation + scoring strict |
| Surcharge SQLite à haut volume | Faible | Moyen | WAL mode + migration PostgreSQL prévue |

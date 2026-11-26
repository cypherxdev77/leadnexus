# 06 — Système d'Envoi d'Emails

> Fichier : `06-envoi-emails.md`  
> Priorité : Haute — feature de monétisation et d'outreach

---

## Vue d'ensemble

Le système d'emailing permet d'envoyer des campagnes massives à partir des leads en DB, en utilisant le compte **ProtonMail Pro** de l'utilisateur via SMTP. Il est entièrement intégré au pipeline et géré depuis le dashboard.

---

## Configuration ProtonMail SMTP

**Paramètres SMTP ProtonMail** (stockés dans `.env`) :

```env
PROTONMAIL_SMTP_HOST=smtp.protonmail.ch
PROTONMAIL_SMTP_PORT=587
PROTONMAIL_SMTP_USER=votre@protonmail.com
PROTONMAIL_SMTP_PASSWORD=<remplacer>
PROTONMAIL_FROM_NAME="LeadsQG"
PROTONMAIL_FROM_EMAIL=votre@protonmail.com
```

**Notes importantes** :
- ProtonMail requiert un **mot de passe d'application** (app password) distinct du mot de passe principal
- Connexion via STARTTLS sur le port 587
- ProtonMail Bridge peut être nécessaire selon la configuration (à tester)
- **Limite d'envoi** : ProtonMail Pro = environ 1 000 emails/jour (à vérifier selon plan)

---

## Architecture du système email

```
[Campagne créée/planifiée]
     ↓
[Résolution des destinataires]  → Filtres → Liste de leads avec emails
     ↓
[Génération des emails]          → Template + variables par lead
     ↓
[Queue d'envoi (asyncio.Queue)]
     ↓
[Email Sender (smtplib)]
     ↓              ↓
[Succès]          [Échec]
  ↓                  ↓
[MAJ email_sends] [Retry ×2, puis log erreur]
     ↓
[Progression WebSocket → Dashboard]
```

---

## Gestion des templates

**Format** : HTML + version texte brut (fallback)  
**Variables disponibles** :

| Variable | Description |
|----------|-------------|
| `{{company_name}}` | Nom de l'entreprise |
| `{{email}}` | Email du destinataire |
| `{{url}}` | URL du site |
| `{{sector}}` | Secteur d'activité |
| `{{first_name}}` | Prénom (si disponible) |
| `{{custom_note}}` | Note personnalisée du lead |
| `{{unsubscribe_url}}` | Lien de désinscription (obligatoire légalement) |

**Éditeur de template (frontend)** :
- Éditeur rich text ou HTML brut (toggle)
- Aperçu en temps réel avec données de test
- Sélecteur de variables avec insertion en un clic

---

## Rate limiting et anti-spam

**Contraintes respectées** :

| Règle | Valeur |
|-------|--------|
| Délai entre deux envois | ≥ 1 seconde (configurable) |
| Max emails/heure | 100 (configurable, par défaut conservateur) |
| Max emails/jour | 800 (sous la limite ProtonMail ~1000) |
| Pause automatique si erreur SMTP | 30 secondes |
| Retry sur erreur temporaire | 2 fois avec délai exponentiel |

**Conformité légale (RGPD / CAN-SPAM)** :
- Lien de désinscription obligatoire dans chaque email
- Enregistrement des désinscriptions en DB (`leads.status = 'unsubscribed'`)
- En-têtes email corrects (`From`, `Reply-To`, `List-Unsubscribe`)

---

## Gestion des erreurs d'envoi

| Erreur | Action |
|--------|--------|
| Connexion SMTP perdue | Reconnexion automatique + retry |
| Adresse invalide (bounce hard) | Marquer `status = 'bounced'`, ne plus envoyer |
| Boîte pleine (bounce soft) | Retry après 24h (max 2 fois) |
| Timeout SMTP | Retry ×2 avec délai |
| Limite quotidienne atteinte | Pause de la campagne + alerte dashboard |

---

## Statuts des envois

| Statut | Description |
|--------|-------------|
| `pending` | En attente d'envoi |
| `sent` | Envoyé avec succès |
| `failed` | Échec après tous les retries |
| `bounced` | Adresse invalide |
| `unsubscribed` | Lead s'est désinscrit |

---

## Suivi et statistiques

**Métriques par campagne** :
- Total destinataires
- Envoyés (count + %)
- Erreurs (count + %)
- Bounces (count + %)
- Désinscriptions (count + %)

**Limites MVP** :
- Pas de tracking des ouvertures (pixel tracking — complexe + vie privée)
- Pas de tracking des clics (nécessite proxy de tracking)
- Ces features sont envisagées en V2

---

## Planification des campagnes

**Options** :
- **Immédiat** : envoi dès confirmation
- **Planifié** : date et heure précises
- **Récurrent** : X emails/jour jusqu'à épuisement de la liste (mode continu)

**Contrôles** :
- Pause manuelle depuis le dashboard
- Reprise depuis le dernier email envoyé (pas de double envoi)
- Annulation (emails non envoyés = abandonnés)

---

## Modules Python correspondants

```
backend/
  email/
    sender.py           # Envoi SMTP via smtplib (connexion, send, retry)
    template.py         # Moteur de template (variables, HTML + texte)
    campaign.py         # Orchestration d'une campagne (queue, progression)
    rate_limiter.py     # Rate limiting par heure/jour
    bounce_handler.py   # Gestion des bounces et erreurs
    scheduler.py        # Planification des campagnes (asyncio ou APScheduler)
    models.py           # CampaignStatus, SendResult (dataclasses)
    config.py           # Lecture config SMTP depuis .env
```

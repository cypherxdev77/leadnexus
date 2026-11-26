# Système Email — LeadsQG

## Configuration ProtonMail SMTP

Deux options pour utiliser ProtonMail :

### Option A — ProtonMail Bridge (recommandé, 100% libre)
1. Installer [ProtonMail Bridge](https://proton.me/mail/bridge) sur votre machine
2. Configurer dans `.env` :
```
PROTONMAIL_SMTP_HOST=127.0.0.1
PROTONMAIL_SMTP_PORT=1025
PROTONMAIL_SMTP_USER=votre@protonmail.com
PROTONMAIL_SMTP_PASSWORD=<remplacer>
PROTONMAIL_FROM_NAME=LeadsQG
PROTONMAIL_FROM_EMAIL=votre@protonmail.com
```

### Option B — SMTP ProtonMail direct (Pro)
```
PROTONMAIL_SMTP_HOST=smtp.protonmail.ch
PROTONMAIL_SMTP_PORT=587
PROTONMAIL_SMTP_USER=votre@protonmail.com
PROTONMAIL_SMTP_PASSWORD=<remplacer>
```

## Créer une campagne (pas-à-pas)

1. Aller sur `/campaigns` → "Nouvelle campagne"
2. Remplir : nom, sujet (avec variables Jinja2), template HTML
3. Variables disponibles : `{{company_name}}`, `{{primary_email}}`, `{{country}}`, `{{sector}}`, `{{score}}`, `{{url}}`
4. Cliquer "Aperçu" pour visualiser avec des données exemple
5. Créer → Cliquer "Lancer"

## Rate Limiting

- Max 300 emails/heure (configurable dans `mailer/rate_limiter.py` L.12)
- Fenêtre glissante sur 1 heure
- Si quota dépassé, la campagne se met en attente automatiquement

## Modules clés

| Module | Fichier | Lignes clés |
|--------|---------|-------------|
| Config SMTP | `mailer/config.py` | L.1–25 (get_email_config()) |
| Templates Jinja2 | `mailer/template.py` | L.20–45 (TemplateRenderer) |
| Envoi SMTP | `mailer/sender.py` | L.25–70 (EmailSender.send_one()) |
| Rate limiter | `mailer/rate_limiter.py` | L.15–50 (RateLimiter.acquire()) |
| Campagne | `mailer/campaign.py` | L.20–90 (CampaignRunner.run()) |
| Scheduler | `mailer/scheduler.py` | L.25–55 (_check_scheduled()) |

#!/usr/bin/env bash
# Configuration SSL Let's Encrypt pour leadnexus.fr
# À exécuter UNE SEULE FOIS après avoir pointé le DNS OVH vers ce serveur.
#
# Prérequis :
#   1. DNS OVH : A record leadnexus.fr → IP du serveur
#   2. DNS OVH : A record www.leadnexus.fr → IP du serveur (ou CNAME → leadnexus.fr)
#   3. nginx en cours d'exécution
#   4. certbot installé  (apt install certbot python3-certbot-nginx)
#
# Usage : sudo bash scripts/setup-ssl.sh

set -e

DOMAIN="leadnexus.fr"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# Lecture de l'email depuis le .env racine du projet
ENV_FILE="$ROOT/.env"
if [ -f "$ENV_FILE" ]; then
  EMAIL=$(grep -E '^EMAIL=' "$ENV_FILE" | cut -d= -f2- | tr -d '"' | tr -d "'")
fi

# ─── Vérifications préliminaires ─────────────────────────────────────────────

if [ "$EUID" -ne 0 ]; then
  echo "Erreur : ce script doit être exécuté en root (sudo)."
  exit 1
fi

if [ -z "$EMAIL" ]; then
  echo "Erreur : variable EMAIL introuvable dans $ENV_FILE."
  echo "Ajoute une ligne EMAIL=ton@email.com dans ce fichier."
  exit 1
fi

echo "→ Email Let's Encrypt : $EMAIL"

if ! command -v certbot &>/dev/null; then
  echo "certbot introuvable. Installation..."
  apt-get update -q
  apt-get install -y certbot python3-certbot-nginx
fi

# ─── Dossier webroot pour les challenges ACME ────────────────────────────────

mkdir -p /var/www/certbot

# ─── Test de la config nginx actuelle ────────────────────────────────────────

echo "→ Vérification de la config nginx..."
nginx -t

echo "→ Rechargement nginx (config HTTP)..."
systemctl reload nginx

# ─── Obtention du certificat SSL ─────────────────────────────────────────────
# On utilise le plugin nginx de certbot : il modifie automatiquement
# /etc/nginx/conf.d/leadnexus.conf pour activer SSL.

echo "→ Obtention du certificat SSL pour $DOMAIN et www.$DOMAIN..."
certbot --nginx \
  -d "$DOMAIN" \
  -d "www.$DOMAIN" \
  --non-interactive \
  --agree-tos \
  --email "$EMAIL" \
  --redirect

# ─── Test final et rechargement ──────────────────────────────────────────────

echo "→ Test de la config nginx finale..."
nginx -t

echo "→ Rechargement nginx avec SSL..."
systemctl reload nginx

echo ""
echo "✓ SSL configuré avec succès !"
echo "  Site accessible sur : https://$DOMAIN"
echo ""
echo "  Le certificat sera renouvelé automatiquement par le timer systemd certbot."
echo "  Pour vérifier : systemctl status certbot.timer"

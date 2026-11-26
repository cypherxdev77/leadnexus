# Exposition Réseau — LeadsQG

## Accès LAN (réseau local)

Next.js écoute sur `0.0.0.0:26000` par défaut en mode dev.

```bash
# Démarrage frontend (accessible en LAN) — Bun requis (PATH : ~/.bun/bin)
cd /path/to/LeadNexus && bun run dev
# ou : cd frontend && bun run dev
# → http://[VOTRE_IP_LAN]:26000

# Trouver votre IP LAN
ip addr show | grep "inet " | grep -v 127.0.0.1
```

### Firewall (Linux/ufw)
```bash
sudo ufw allow 26000/tcp
sudo ufw reload
```

## Accès externe

### Option 1 — Cloudflare Tunnel (sans ouvrir de ports)
```bash
# Installer cloudflared
curl -L https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -o /usr/local/bin/cloudflared
chmod +x /usr/local/bin/cloudflared

# Tunnel temporaire (pour tests)
cloudflared tunnel --url http://localhost:26000
```

### Option 2 — Nginx reverse proxy
```nginx
server {
    listen 80;
    server_name leadsqg.mondomaine.com;
    
    location / {
        proxy_pass http://127.0.0.1:26000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

## PM2 (gestion des processus en production)

```bash
npm install -g pm2

# Backend FastAPI
pm2 start "uvicorn app.main:app --host 0.0.0.0 --port 8000" \
  --name leadsqg-backend --cwd /path/to/Project/backend

# Frontend Next.js (Bun : adapter le PATH pour pm2, ou utiliser le chemin absolu de bun)
pm2 start "bun run start" \
  --name leadsqg-frontend --cwd /path/to/LeadNexus/frontend

pm2 save
pm2 startup
```

## Démarrage complet (développement)

```bash
# Terminal 1 — Backend
cd /home/trinity/Documents/DEVS/CursorPro/Project/backend
source .venv/bin/activate
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload --reload-exclude 'tests/**'

# Terminal 2 — Frontend (depuis la racine du dépôt ou frontend/)
cd /path/to/LeadNexus
bun run dev
# → http://localhost:26000
# → http://[IP_LAN]:26000
```

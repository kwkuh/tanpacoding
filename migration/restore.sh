#!/bin/bash
set -e

echo '═══════════════════════════════════════════════'
echo '  anton.bot — Full Server Restore Script'
echo '  Run on NEW server after transferring backup'
echo '═══════════════════════════════════════════════'

ARCHIVE=$(ls /root/antonbot-backup-*.tar.gz 2>/dev/null | sort -r | head -1)
if [ -z "$ARCHIVE" ]; then
    echo '❌ No backup archive found in /root/'
    echo 'Place antonbot-backup-YYYY-MM-DD.tar.gz in /root/ first'
    exit 1
fi

echo "Using: $ARCHIVE"
BACKUP_DIR=$(basename "$ARCHIVE" .tar.gz)
cd /root
tar -xzf "$ARCHIVE"

echo ''
echo '[1/10] Installing system dependencies...'
apt-get update -qq
apt-get install -y -qq curl git nginx certbot python3-certbot-nginx docker.io docker-compose-plugin

echo ''
echo '[2/10] Installing Node.js 22 + pnpm...'
if ! command -v node &>/dev/null; then
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
    apt-get install -y -qq nodejs
fi
npm install -g pnpm pm2

echo ''
echo '[3/10] Installing OpenClaw...'
if ! command -v openclaw &>/dev/null; then
    curl -fsSL https://get.openclaw.io | bash
fi

echo ''
echo '[4/10] Cloning anton.bot repo...'
if [ ! -d /root/anton-bot ]; then
    git clone https://github.com/kwkuh/anton-bot.git /root/anton-bot
fi
cd /root/anton-bot

echo ''
echo '[5/10] Restoring environment files...'
cp "/root/${BACKUP_DIR}/env/.env" /root/anton-bot/.env
cp "/root/${BACKUP_DIR}/env/.env.docker" /root/anton-bot/.env.docker 2>/dev/null || true

echo ''
echo '[6/10] Restoring SQLite database...'
mkdir -p /root/anton-bot/data
cp -r "/root/${BACKUP_DIR}/db/sqlite/"* /root/anton-bot/data/ 2>/dev/null || true

echo ''
echo '[7/10] Restoring PostgreSQL...'
systemctl start docker 2>/dev/null || true
docker run -d --name antonbot-pg     -e POSTGRES_DB=team9     -e POSTGRES_USER=team9     -e POSTGRES_PASSWORD=team9_password_2026     -p 5432:5432     --restart unless-stopped     postgres:15
echo 'Waiting for PG to start...'
sleep 10
if [ -f "/root/${BACKUP_DIR}/db/pg_dump_all.sql" ]; then
    docker exec -i antonbot-pg psql -U team9 < "/root/${BACKUP_DIR}/db/pg_dump_all.sql"
    echo '  PG data restored'
fi

echo ''
echo '[8/10] Restoring OpenClaw configs...'
cp -r "/root/${BACKUP_DIR}/openclaw/global/" /root/.openclaw/ 2>/dev/null || true
for dir in "/root/${BACKUP_DIR}/openclaw/.openclaw-"*/; do
    if [ -d "$dir" ]; then
        name=$(basename "$dir")
        cp -r "$dir" "/root/${name}/"
    fi
done
cp "/root/${BACKUP_DIR}/openclaw/openclaw_token" /root/.openclaw_token 2>/dev/null || true

echo ''
echo '[9/10] Building app...'
cd /root/anton-bot
pnpm install
pnpm build

echo ''
echo '[10/10] Starting services...'
# Update ecosystem.config.cjs path
sed -i "s|/root/chatclaw|/root/anton-bot|g" ecosystem.config.cjs
sed -i "s|/root/chatclaw|/root/anton-bot|g" .env 2>/dev/null || true

pm2 start ecosystem.config.cjs
pm2 save
pm2 startup

# Restore landing page
if [ -f "/root/${BACKUP_DIR}/landing/antonbot-landing.tar.gz" ]; then
    cd /root
    tar -xzf "/root/${BACKUP_DIR}/landing/antonbot-landing.tar.gz"
    cd /root/antonbot-landing
    npm install
    pm2 start npm --name antonbot-landing -- start
    pm2 save
fi

# Restore nginx
echo ''
echo '⚠  Nginx config backed up but NOT auto-restored (domain/IP may differ)'
echo '   Backup at: /root/'""'/nginx/'
echo '   Copy manually: cp /root/'""'/nginx/sites-enabled/* /etc/nginx/sites-enabled/'
echo '   Then: certbot --nginx -d app.anton.bot -d anton.bot'

# Start OpenClaw gateways
echo ''
echo 'Starting OpenClaw gateways...'
cd /root/.openclaw
openclaw gateway start 2>/dev/null || true
for dir in /root/.openclaw-*/; do
    if [ -d "" ] && [ -f "openclaw.json" ]; then
        cd ""
        openclaw gateway start 2>/dev/null &
    fi
done
wait

echo ''
echo '═══════════════════════════════════════════════'
echo '  ✅ Restore complete!'
echo ''
echo '  Checklist:'
echo '  [ ] Update DNS to point to new server IP'
echo '  [ ] Setup SSL: certbot --nginx -d app.anton.bot'
echo '  [ ] Verify nginx config and restart: nginx -t && systemctl reload nginx'
echo '  [ ] Test: curl http://localhost:4000'
echo '  [ ] Test chat: open https://app.anton.bot'
echo '═══════════════════════════════════════════════'

# Cleanup
rm -rf "/root/${BACKUP_DIR}"

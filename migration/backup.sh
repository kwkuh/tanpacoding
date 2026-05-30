#!/bin/bash
set -e

# ══════════════════════════════════════════════════════════════
# anton.bot — Full Server Backup Script
# Run on CURRENT server to create migration package
# Output: /root/antonbot-backup-YYYY-MM-DD.tar.gz
# ══════════════════════════════════════════════════════════════

DATE=$(date +%Y-%m-%d)
BACKUP_DIR="/root/antonbot-backup-${DATE}"
APP_DIR="/root/chatclaw"

echo "═══════════════════════════════════════════════"
echo "  anton.bot Full Backup — ${DATE}"
echo "═══════════════════════════════════════════════"

rm -rf "${BACKUP_DIR}"
mkdir -p "${BACKUP_DIR}"/{db,openclaw,nginx,ssl,pm2,landing,env}

# ── 1. Environment Files ─────────────────────────────────────
echo "[1/9] Backing up environment files..."
cp "${APP_DIR}/.env" "${BACKUP_DIR}/env/.env"
cp "${APP_DIR}/.env.docker" "${BACKUP_DIR}/env/.env.docker" 2>/dev/null || true

# ── 2. SQLite Database ────────────────────────────────────────
echo "[2/9] Backing up SQLite database..."
cp -r "${APP_DIR}/data/" "${BACKUP_DIR}/db/sqlite/"

# ── 3. PostgreSQL Dump ────────────────────────────────────────
echo "[3/9] Dumping PostgreSQL..."
PG_CONTAINER=$(docker ps --filter name=pg --format '{{.Names}}' | head -1)
if [ -n "${PG_CONTAINER}" ]; then
    docker exec "${PG_CONTAINER}" pg_dumpall -U team9 > "${BACKUP_DIR}/db/pg_dump_all.sql"
    echo "   PG container: ${PG_CONTAINER}"
    echo "   Dump size: $(du -h "${BACKUP_DIR}/db/pg_dump_all.sql" | cut -f1)"
else
    echo "   ⚠ No PostgreSQL container found — skipping"
fi

# ── 4. OpenClaw Configs ──────────────────────────────────────
echo "[4/9] Backing up OpenClaw configs..."
# Global config
cp -r /root/.openclaw/ "${BACKUP_DIR}/openclaw/global/" 2>/dev/null || true
# Per-user configs
for dir in /root/.openclaw-*/; do
    if [ -d "$dir" ]; then
        name=$(basename "$dir")
        cp -r "$dir" "${BACKUP_DIR}/openclaw/${name}/"
    fi
done
# Token file
cp /root/.openclaw_token "${BACKUP_DIR}/openclaw/openclaw_token" 2>/dev/null || true
USER_CONFIGS=$(ls -d /root/.openclaw-*/ 2>/dev/null | wc -l)
echo "   Global + ${USER_CONFIGS} per-user configs backed up"

# ── 5. Nginx Config ──────────────────────────────────────────
echo "[5/9] Backing up Nginx config..."
cp -r /etc/nginx/ "${BACKUP_DIR}/nginx/" 2>/dev/null || true

# ── 6. SSL Certificates ─────────────────────────────────────
echo "[6/9] Backing up SSL certificates..."
cp -rL /etc/letsencrypt/ "${BACKUP_DIR}/ssl/" 2>/dev/null || true

# ── 7. PM2 Config ────────────────────────────────────────────
echo "[7/9] Backing up PM2 config..."
pm2 save 2>/dev/null
cp /root/.pm2/dump.pm2 "${BACKUP_DIR}/pm2/dump.pm2" 2>/dev/null || true
cp "${APP_DIR}/ecosystem.config.cjs" "${BACKUP_DIR}/pm2/ecosystem.config.cjs"
pm2 list 2>/dev/null > "${BACKUP_DIR}/pm2/process-list.txt"

# ── 8. Landing Page ──────────────────────────────────────────
echo "[8/9] Backing up landing page..."
if [ -d /root/antonbot-landing ]; then
    tar -czf "${BACKUP_DIR}/landing/antonbot-landing.tar.gz" -C /root antonbot-landing/         --exclude='node_modules' --exclude='.next' 2>/dev/null
    echo "   Landing page archived"
else
    echo "   ⚠ No landing page found — skipping"
fi

# ── 9. Create Archive ────────────────────────────────────────
echo "[9/9] Creating final archive..."
ARCHIVE="/root/antonbot-backup-${DATE}.tar.gz"
tar -czf "${ARCHIVE}" -C /root "antonbot-backup-${DATE}/"

echo ""
echo "═══════════════════════════════════════════════"
echo "  ✅ Backup complete!"
echo "  📦 Archive: ${ARCHIVE}"
echo "  📏 Size: $(du -h "${ARCHIVE}" | cut -f1)"
echo "═══════════════════════════════════════════════"
echo ""
echo "Contents:"
echo "  env/          → .env files (API keys, secrets)"
echo "  db/sqlite/    → SQLite database (users, messages, conversations)"
echo "  db/pg_dump    → PostgreSQL dump (agent provisioning data)"
echo "  openclaw/     → Global + 36 per-user OpenClaw configs"
echo "  nginx/        → Nginx configuration"
echo "  ssl/          → SSL certificates"
echo "  pm2/          → PM2 process dump + ecosystem config"
echo "  landing/      → Landing page source"
echo ""
echo "Transfer to new server:"
echo "  scp ${ARCHIVE} root@NEW_SERVER:/root/"
echo "  Then run: bash migration/restore.sh"

# Cleanup temp dir
rm -rf "${BACKUP_DIR}"

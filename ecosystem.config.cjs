const fs = require('fs');
const path = require('path');

// Load .env manually
let envFile = '';
try { envFile = fs.readFileSync(path.join(__dirname, '.env'), 'utf8'); } catch {}
const env = {};
envFile.split('\n').forEach(line => {
  line = line.trim();
  if (!line || line.startsWith('#')) return;
  const idx = line.indexOf('=');
  if (idx > 0) {
    env[line.slice(0, idx)] = line.slice(idx + 1);
  }
});

module.exports = {
  apps: [{
    name: 'tanpacoding',
    script: 'npm',
    args: 'run start:listen',
    cwd: '/opt/tanpacoding',
    env: { ...env, PORT: '3010', NODE_ENV: 'production' },
  }]
};

import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

let _db: BetterSQLite3Database<typeof schema> | null = null;
let _sqlite: any = null;

export function getDb(): BetterSQLite3Database<typeof schema> {
  if (!_db) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Database = require("better-sqlite3");
    const { join } = require("path");
    const { existsSync, mkdirSync } = require("fs");

    const DATA_DIR = process.env.ANTONBOT_DATA_DIR || join(process.cwd(), "data");
    if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });

    const sqlite = new Database(join(DATA_DIR, "tanpacoding.db"));
    sqlite.pragma("journal_mode = WAL");

    sqlite.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT,
        password_hash TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS companies (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, logo TEXT, description TEXT,
        runtime_type TEXT NOT NULL DEFAULT 'openclaw',
        gateway_url TEXT NOT NULL DEFAULT '', gateway_token TEXT NOT NULL DEFAULT '',
        model TEXT, channels TEXT, custom_headers TEXT,
        user_id TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS agents (
        id TEXT PRIMARY KEY, company_id TEXT NOT NULL, name TEXT NOT NULL, avatar TEXT,
        description TEXT NOT NULL DEFAULT '', specialty TEXT NOT NULL DEFAULT 'general',
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS teams (
        id TEXT PRIMARY KEY, company_id TEXT NOT NULL, name TEXT NOT NULL, avatar TEXT, description TEXT,
        agent_ids TEXT NOT NULL DEFAULT '[]', created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL DEFAULT '',
        target_type TEXT NOT NULL, target_id TEXT NOT NULL,
        role TEXT NOT NULL, agent_id TEXT, content TEXT NOT NULL DEFAULT '',
        attachments TEXT, tool_calls TEXT,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY, target_type TEXT NOT NULL, target_id TEXT NOT NULL,
        company_id TEXT NOT NULL, title TEXT NOT NULL DEFAULT 'New Chat',
        created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS subscription_plans (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT,
        stripe_price_id TEXT, price INTEGER NOT NULL DEFAULT 0,
        currency TEXT NOT NULL DEFAULT 'usd', interval TEXT NOT NULL DEFAULT 'month',
        features TEXT, max_agents INTEGER DEFAULT 1, max_messages INTEGER DEFAULT 100,
        is_active INTEGER DEFAULT 1, sort_order INTEGER DEFAULT 0,
        created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
      );
    `);

    // Migrations for existing databases (safe to re-run)
    const migrations = [
      `ALTER TABLE messages ADD COLUMN attachments TEXT`,
      `ALTER TABLE messages ADD COLUMN tool_calls TEXT`,
      `ALTER TABLE teams ADD COLUMN avatar TEXT`,
      `ALTER TABLE companies ADD COLUMN channels TEXT`,
      // SaaS migrations - v2
      `ALTER TABLE users ADD COLUMN stripe_customer_id TEXT`,
      `ALTER TABLE users ADD COLUMN subscription_plan TEXT DEFAULT 'free'`,
      `ALTER TABLE users ADD COLUMN subscription_status TEXT DEFAULT 'inactive'`,
      `ALTER TABLE users ADD COLUMN stripe_subscription_id TEXT`,
      `ALTER TABLE users ADD COLUMN credits INTEGER DEFAULT 0`,
      `ALTER TABLE users ADD COLUMN is_admin INTEGER DEFAULT 0`,
      `ALTER TABLE users ADD COLUMN email_verified INTEGER DEFAULT 0`,
      `ALTER TABLE users ADD COLUMN email_verify_token TEXT`,
      `ALTER TABLE users ADD COLUMN reset_password_token TEXT`,
      `ALTER TABLE users ADD COLUMN reset_password_expires INTEGER`,
      `ALTER TABLE users ADD COLUMN image TEXT`,
      `ALTER TABLE users ADD COLUMN provider TEXT DEFAULT 'credentials'`,
      // Servers & Integrations tables - v3
      `CREATE TABLE IF NOT EXISTS servers (id TEXT PRIMARY KEY, name TEXT NOT NULL, provider TEXT NOT NULL DEFAULT 'self', provider_id TEXT, ip TEXT, region TEXT, status TEXT NOT NULL DEFAULT 'unknown', specs TEXT, agent_ids TEXT DEFAULT '[]', deploy_config TEXT, ssh_key_id TEXT, labels TEXT, monthly_price INTEGER DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS integrations (id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'inactive', config TEXT, api_key TEXT, webhook_url TEXT, metadata TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS partner_tokens (id TEXT PRIMARY KEY, name TEXT NOT NULL, token TEXT NOT NULL UNIQUE, partner TEXT NOT NULL, permissions TEXT DEFAULT 'read', expires_at INTEGER, last_used_at INTEGER, request_count INTEGER DEFAULT 0, is_active INTEGER NOT NULL DEFAULT 1, created_by TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS credentials (id TEXT PRIMARY KEY, category TEXT NOT NULL DEFAULT 'general', label TEXT NOT NULL, service TEXT, host TEXT, port TEXT, username TEXT, password TEXT, api_key TEXT, token TEXT, extra TEXT, notes TEXT, is_pinned INTEGER DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS user_logins (id TEXT PRIMARY KEY, user_id TEXT, email TEXT, ip TEXT, country TEXT, country_code TEXT, city TEXT, region TEXT, latitude REAL, longitude REAL, isp TEXT, is_usa INTEGER DEFAULT 0, device TEXT, browser TEXT, os TEXT, method TEXT, created_at INTEGER NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS waitlist (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT, company TEXT, ip TEXT, country TEXT, created_at INTEGER NOT NULL)`,
      // Per-user dashboard agents (renamable, synced for all users) - v4
      `ALTER TABLE agents ADD COLUMN user_id TEXT`,
      `ALTER TABLE agents ADD COLUMN role TEXT`,
      `ALTER TABLE agents ADD COLUMN model TEXT`,
      `ALTER TABLE agents ADD COLUMN system_prompt TEXT`,
      `ALTER TABLE agents ADD COLUMN profile TEXT`,
      `ALTER TABLE agents ADD COLUMN server TEXT`,
      `ALTER TABLE agents ADD COLUMN team_enabled INTEGER DEFAULT 1`,
      `ALTER TABLE agents ADD COLUMN provision_state TEXT DEFAULT 'none'`,
      `ALTER TABLE agents ADD COLUMN custom INTEGER DEFAULT 1`,
      `ALTER TABLE agents ADD COLUMN updated_at INTEGER`,
    ];
    for (const sql of migrations) {
      try { sqlite.exec(sql); } catch { /* Column already exists */ }
    }

    _sqlite = sqlite;
    _db = drizzle(sqlite, { schema });
  }
  return _db;
}

export function getRawDb() { getDb(); return _sqlite; }
export { schema };

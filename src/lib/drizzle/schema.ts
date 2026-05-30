import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name"),
  passwordHash: text("password_hash").notNull(),
  // SaaS fields
  stripeCustomerId: text("stripe_customer_id"),
  subscriptionPlan: text("subscription_plan").default("free"),
  subscriptionStatus: text("subscription_status").default("inactive"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  credits: integer("credits").default(0),
  isAdmin: integer("is_admin").default(0),
  emailVerified: integer("email_verified").default(0),
  emailVerifyToken: text("email_verify_token"),
  resetPasswordToken: text("reset_password_token"),
  resetPasswordExpires: integer("reset_password_expires"),
  image: text("image"),
  provider: text("provider").default("credentials"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const companies = sqliteTable("companies", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  logo: text("logo"),
  description: text("description"),
  runtimeType: text("runtime_type").notNull().default("openclaw"),
  gatewayUrl: text("gateway_url").notNull().default(""),
  gatewayToken: text("gateway_token").notNull().default(""),
  model: text("model"),
  channels: text("channels"),
  customHeaders: text("custom_headers"),
  userId: text("user_id"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const agents = sqliteTable("agents", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull().default(""),
  userId: text("user_id"),
  name: text("name").notNull(),
  avatar: text("avatar"),
  description: text("description").notNull().default(""),
  specialty: text("specialty").notNull().default("general"),
  role: text("role"),
  model: text("model"),
  systemPrompt: text("system_prompt"),
  profile: text("profile"), // JSON: AgentProfile
  server: text("server"), // JSON: ServerSpec
  teamEnabled: integer("team_enabled").default(1),
  provisionState: text("provision_state").default("none"),
  custom: integer("custom").default(1),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at"),
});

export const teams = sqliteTable("teams", {
  id: text("id").primaryKey(),
  companyId: text("company_id").notNull(),
  name: text("name").notNull(),
  avatar: text("avatar"),
  description: text("description"),
  agentIds: text("agent_ids").notNull().default("[]"),
  createdAt: integer("created_at").notNull(),
});

export const messages = sqliteTable("messages", {
  id: text("id").primaryKey(),
  conversationId: text("conversation_id").notNull().default(""),
  targetType: text("target_type").notNull(),
  targetId: text("target_id").notNull(),
  role: text("role").notNull(),
  agentId: text("agent_id"),
  content: text("content").notNull().default(""),
  attachments: text("attachments"),
  toolCalls: text("tool_calls"),
  createdAt: integer("created_at").notNull(),
});

export const conversations = sqliteTable("conversations", {
  id: text("id").primaryKey(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id").notNull(),
  companyId: text("company_id").notNull(),
  title: text("title").notNull().default("New Chat"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

// Subscription plans table for admin to manage pricing
export const subscriptionPlans = sqliteTable("subscription_plans", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  stripePriceId: text("stripe_price_id"),
  price: integer("price").notNull().default(0), // in cents
  currency: text("currency").notNull().default("usd"),
  interval: text("interval").notNull().default("month"), // month | year
  features: text("features"), // JSON array of feature strings
  maxAgents: integer("max_agents").default(1),
  maxMessages: integer("max_messages").default(100),
  isActive: integer("is_active").default(1),
  sortOrder: integer("sort_order").default(0),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

// Servers — VPS instances (Hetzner, Fly.io, self-managed)
export const servers = sqliteTable("servers", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  provider: text("provider").notNull().default("self"), // hetzner | flyio | self
  providerId: text("provider_id"), // Hetzner server ID or Fly machine ID
  ip: text("ip"),
  region: text("region"),
  status: text("status").notNull().default("unknown"), // running | stopped | creating | error
  specs: text("specs"), // JSON: { cpu, ram, disk, os, type }
  agentIds: text("agent_ids").default("[]"), // JSON array of deployed agent IDs
  deployConfig: text("deploy_config"), // JSON: deployment template/config
  sshKeyId: text("ssh_key_id"),
  labels: text("labels"), // JSON key-value
  monthlyPrice: integer("monthly_price").default(0), // cents
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

// Integrations — partner services (Gravity, Telegram, Discord, etc.)
export const integrations = sqliteTable("integrations", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull(), // gravity | telegram | discord | whatsapp | slack | custom
  status: text("status").notNull().default("inactive"), // active | inactive | error
  config: text("config"), // JSON: provider-specific config
  apiKey: text("api_key"),
  webhookUrl: text("webhook_url"),
  metadata: text("metadata"), // JSON: extra data, stats, etc.
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

// Partner API tokens — for external teams (Gravity, etc.)
export const partnerTokens = sqliteTable("partner_tokens", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),            // e.g. "Gravity Team"
  token: text("token").notNull().unique(),  // the actual bearer token
  partner: text("partner").notNull(),       // gravity | custom
  permissions: text("permissions").default("read"), // read | read-write | admin
  expiresAt: integer("expires_at"),         // null = never expires
  lastUsedAt: integer("last_used_at"),
  requestCount: integer("request_count").default(0),
  isActive: integer("is_active").notNull().default(1), // 1=active, 0=revoked
  createdBy: text("created_by"),            // admin email who created it
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

// Admin Credentials Vault — store important credentials, logins, API keys, etc.
export const credentials = sqliteTable("credentials", {
  id: text("id").primaryKey(),
  category: text("category").notNull().default("general"),
  label: text("label").notNull(),
  service: text("service"),
  host: text("host"),
  port: text("port"),
  username: text("username"),
  password: text("password"),
  apiKey: text("api_key"),
  token: text("token"),
  extra: text("extra"),
  notes: text("notes"),
  isPinned: integer("is_pinned").default(0),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

// API Logs — tracks all API calls, events, errors
export const apiLogs = sqliteTable("api_logs", {
  id: text("id").primaryKey(),
  timestamp: integer("timestamp").notNull(),
  method: text("method").notNull(),                // GET | POST | PUT | DELETE
  path: text("path").notNull(),                    // /api/gravity, /api/auth/..., etc.
  status: integer("status"),                        // HTTP status code
  durationMs: integer("duration_ms"),               // Request duration in ms
  type: text("type").notNull().default("api"),      // api | auth | gravity | partner | admin | system | error | chat
  userId: text("user_id"),
  userEmail: text("user_email"),
  ip: text("ip"),
  userAgent: text("user_agent"),
  requestBody: text("request_body"),                // JSON (truncated)
  responseSummary: text("response_summary"),         // JSON (key info only)
  error: text("error"),
  meta: text("meta"),                               // JSON — extra context
});

// Waitlist — collects emails from non-USA or post-limit users
export const waitlist = sqliteTable("waitlist", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  country: text("country"),
  ip: text("ip"),
  source: text("source").default("organic"),
  referredBy: text("referred_by"),
  referralCode: text("referral_code"),
  referralCount: integer("referral_count").default(0),
  paid: integer("paid").default(0),
  status: text("status").default("pending"),
  createdAt: integer("created_at").notNull(),
});

// Referrals — tracks who referred whom
export const referrals = sqliteTable("referrals", {
  id: text("id").primaryKey(),
  referralCode: text("referral_code").notNull(),
  referrerId: text("referrer_id").notNull(),
  refereeEmail: text("referee_email").notNull(),
  createdAt: integer("created_at").notNull(),
});

// User Login Tracking — geo + device data per login event
export const userLogins = sqliteTable("user_logins", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  email: text("email"),
  ip: text("ip"),
  countryCode: text("country_code"),
  country: text("country"),
  city: text("city"),
  region: text("region"),
  org: text("org"),
  isUSA: integer("is_usa").default(0),
  userAgent: text("user_agent"),
  device: text("device"),           // mobile | desktop | tablet
  browser: text("browser"),
  os: text("os"),
  method: text("method"),           // pin | email | google
  createdAt: integer("created_at").notNull(),
});

/**
 * Pre-baked blueprint library used for the anonymous landing demo.
 *
 * When a logged-in user submits, we forward to the live TACO gateway
 * (DeepSeek). For unauthenticated landing-page visitors, we serve a
 * pre-baked blueprint matched by keywords — same UX (typewriter stream),
 * zero LLM cost, predictable demo for judges.
 */

export type BlueprintCategory =
  | "crm"
  | "booking"
  | "inventory"
  | "support"
  | "marketplace"
  | "custom";

export interface BlueprintSection {
  key: string;
  title: string;
  body: string;
}

export interface Blueprint {
  category: BlueprintCategory;
  emoji: string;
  productName: string;
  readinessScore: number;
  readinessNote: string;
  roi: {
    timeSaved: string;
    revisionsAvoided: string;
    handoffSpeed: string;
  };
  sections: BlueprintSection[];
  /** The actual ready-to-paste Trae prompt. */
  traePrompt: string;
}

const CRM: Blueprint = {
  category: "crm",
  emoji: "📇",
  productName: "Lean Agency CRM",
  readinessScore: 88,
  readinessNote:
    "Target users, app type, and core modules sangat jelas. Yang masih perlu konfirmasi: multi-team support dan import dari CSV.",
  roi: {
    timeSaved: "~6 jam meeting requirement",
    revisionsAvoided: "3-4 siklus revisi requirement",
    handoffSpeed: "Trae bisa langsung mulai (vs 2 minggu eksplorasi)",
  },
  sections: [
    {
      key: "summary",
      title: "Product summary",
      body:
        "CRM ringan untuk agensi kecil. Manage leads, track deal stages, ingatkan follow-up, simpan catatan customer, dan forecast revenue bulanan.",
    },
    {
      key: "users",
      title: "Target users",
      body:
        "• Agency owner — overview pipeline & revenue\n• Sales team — kelola leads & follow-up\n• Account manager — track deals existing client\n• Admin — input data & maintain hygiene",
    },
    {
      key: "modules",
      title: "Core modules",
      body:
        "1. Lead management (capture, qualify, assign)\n2. Deal pipeline (Kanban stages)\n3. Customer notes (timeline per lead)\n4. Follow-up reminders (email + in-app)\n5. Revenue forecast (probability-weighted)\n6. Activity history (audit log)",
    },
    {
      key: "schema",
      title: "Database schema",
      body:
        "users(id, name, email, role, created_at)\nleads(id, name, company, source, status, owner_id, value, created_at)\nactivities(id, lead_id, type, note, due_date, completed)\ndeals(id, lead_id, stage, value, probability, expected_close_date)\nnotes(id, lead_id, content, created_by, created_at)",
    },
    {
      key: "workflow",
      title: "Workflow logic",
      body:
        "1. Lead masuk → auto-assign ke salesperson dengan beban paling sedikit\n2. Salesperson tambah note + set follow-up date\n3. System kirim reminder H-1 follow-up (email + in-app)\n4. Setiap interaction → deal stage bisa di-update\n5. Forecast bulan ini = SUM(deal.value × deal.probability)",
    },
    {
      key: "integrations",
      title: "Integration plan",
      body:
        "• Email — follow-up reminders (Resend/Postmark)\n• Google Calendar — sync scheduled follow-ups\n• Slack — team notifications saat deal moved\n• CSV export — reporting bulanan",
    },
    {
      key: "acceptance",
      title: "Acceptance criteria",
      body:
        "✓ User bisa create/edit/delete lead\n✓ User bisa drag deal antar stages\n✓ User bisa add notes ke lead\n✓ Reminder follow-up jalan tepat waktu\n✓ Dashboard menampilkan total pipeline + forecast\n✓ Export CSV per range tanggal",
    },
  ],
  traePrompt: `Build a lean CRM web app for small agencies called "Lean Agency CRM" with the following spec:

CORE GOAL
Help agencies manage leads, track deal pipeline, store customer notes, send follow-up reminders, and forecast revenue.

USERS
agency owner, sales team, account manager, admin.

PAGES
1. /dashboard — pipeline summary, forecast widget, today's follow-ups
2. /leads — sortable/filterable list, "Add Lead" button
3. /leads/[id] — lead detail with notes timeline + activity log
4. /pipeline — Kanban board with drag-to-stage
5. /forecast — monthly revenue forecast (probability-weighted)
6. /settings — team, integrations, reminder preferences

DATABASE SCHEMA (PostgreSQL)
users(id, name, email, role, created_at)
leads(id, name, company, source, status, owner_id, value, created_at)
activities(id, lead_id, type, note, due_date, completed)
deals(id, lead_id, stage, value, probability, expected_close_date)
notes(id, lead_id, content, created_by, created_at)

WORKFLOW
- New lead auto-assigned to salesperson with smallest open-deal count
- Email reminder H-1 follow-up date (use Resend)
- Forecast = SUM(deal.value × deal.probability) for current month

INTEGRATIONS
Resend (email), Google Calendar (sync), Slack (notifications), CSV export

STACK
Next.js 15 App Router, TypeScript, Tailwind, shadcn/ui, Drizzle ORM, PostgreSQL, NextAuth (email+password).

CONSTRAINTS
- Mobile-first responsive
- Optimistic UI for Kanban drag
- Forecast widget updates live (server actions)
- All forms client-validated with Zod`,
};

const BOOKING: Blueprint = {
  category: "booking",
  emoji: "📅",
  productName: "Clinic Booking System",
  readinessScore: 84,
  readinessNote:
    "Skenario booking + reminder + payment jelas. Yang masih perlu konfirmasi: model multi-dokter vs single-dokter, dan refund policy.",
  roi: {
    timeSaved: "~4 jam diskusi flow booking",
    revisionsAvoided: "Konflik double-booking diset dari schema",
    handoffSpeed: "Trae langsung punya state machine",
  },
  sections: [
    {
      key: "summary",
      title: "Product summary",
      body:
        "Sistem booking online untuk klinik kecil/menengah. Customer bisa pilih dokter, pilih slot, bayar DP, dan auto-reminder H-1.",
    },
    {
      key: "users",
      title: "Target users",
      body:
        "• Customer — book appointment\n• Dokter — lihat jadwal harian, mark consultation done\n• Klinik admin — set availability, manage refund, lihat revenue",
    },
    {
      key: "modules",
      title: "Core modules",
      body:
        "1. Availability calendar per dokter\n2. Booking flow (pick → pay → confirm)\n3. Payment integration (QRIS/Midtrans)\n4. Reminder system (H-1 WA + email)\n5. Refund & reschedule\n6. Daily schedule view per dokter",
    },
    {
      key: "schema",
      title: "Database schema",
      body:
        "users(id, name, email, phone, role)\ndoctors(id, user_id, specialty, consultation_fee, slot_duration)\navailability(id, doctor_id, day_of_week, start_time, end_time)\nbookings(id, doctor_id, customer_id, slot_start, slot_end, status, payment_id, created_at)\npayments(id, booking_id, amount, provider, status, paid_at)",
    },
    {
      key: "workflow",
      title: "Workflow logic",
      body:
        "1. Customer pilih dokter → tampilkan slot tersedia (next 14 hari)\n2. Pilih slot → lock 5 menit + redirect ke payment\n3. Payment success → status=confirmed, kirim WA confirmation\n4. H-1 jam 9 pagi → cron kirim reminder WA + email\n5. Dokter mark 'done' → trigger review request",
    },
    {
      key: "integrations",
      title: "Integration plan",
      body:
        "• Midtrans/QRIS — payment\n• WhatsApp Business API — reminder\n• Resend — email confirmation\n• Google Calendar sync — dokter\n• Optional: SMS gateway fallback",
    },
    {
      key: "acceptance",
      title: "Acceptance criteria",
      body:
        "✓ Customer bisa book dalam <60 detik\n✓ Tidak ada double-booking (DB constraint + slot lock)\n✓ Payment timeout 5 menit auto-release slot\n✓ Reminder H-1 terkirim 100%\n✓ Admin bisa refund + reschedule\n✓ Dokter melihat jadwal hari ini di mobile",
    },
  ],
  traePrompt: `Build "Clinic Booking System" — an online appointment booking web app for small/medium clinics.

CORE GOAL
Customer can pick doctor, pick available slot, pay deposit, receive auto-reminder 1 day before.

USERS
Customer, doctor, clinic admin.

PAGES
1. / — landing with "Book Now" CTA + doctor list
2. /doctors/[id] — doctor profile + available slots
3. /booking/[id] — booking detail + payment status
4. /admin/schedule — admin view all bookings
5. /admin/doctors — manage doctors + availability
6. /doctor/today — doctor's today schedule (mobile-first)

DATABASE SCHEMA (PostgreSQL)
users(id, name, email, phone, role)
doctors(id, user_id, specialty, consultation_fee, slot_duration)
availability(id, doctor_id, day_of_week, start_time, end_time)
bookings(id, doctor_id, customer_id, slot_start, slot_end, status, payment_id, created_at)
payments(id, booking_id, amount, provider, status, paid_at)

WORKFLOW
- Pick slot → 5min lock → payment redirect
- Payment success → status=confirmed → WA confirmation
- Cron daily 09:00 → send H-1 reminder
- Slot lock expires → auto-release

INTEGRATIONS
Midtrans (QRIS payment), WhatsApp Cloud API (reminders), Resend (email), Google Calendar (doctor sync)

STACK
Next.js 15, TypeScript, Tailwind, shadcn/ui, Drizzle ORM, PostgreSQL, NextAuth, BullMQ for cron.

CONSTRAINTS
- DB unique constraint on (doctor_id, slot_start) to prevent double-booking
- Slot lock implemented with Redis SETNX + TTL
- Mobile-first for /doctor/today view
- All times stored UTC, displayed Asia/Jakarta`,
};

const INVENTORY: Blueprint = {
  category: "inventory",
  emoji: "📦",
  productName: "Minimarket Inventory",
  readinessScore: 82,
  readinessNote:
    "Stock + supplier + alert sudah clear. Yang perlu dikonfirmasi: barcode scanner integration dan multi-warehouse.",
  roi: {
    timeSaved: "~5 jam stock-take manual per minggu",
    revisionsAvoided: "Reorder logic udah baked di blueprint",
    handoffSpeed: "Trae punya schema + cron untuk alert",
  },
  sections: [
    {
      key: "summary",
      title: "Product summary",
      body:
        "Inventory dashboard untuk minimarket / toko kelontong. Track stock real-time, manage supplier, auto-alert kalau stok mendekati reorder point.",
    },
    {
      key: "users",
      title: "Target users",
      body:
        "• Owner — overview stok + revenue\n• Kasir — input transaction (auto-decrement stok)\n• Manager — terima alert + create PO\n• Supplier — view incoming PO (optional portal)",
    },
    {
      key: "modules",
      title: "Core modules",
      body:
        "1. Product catalog (SKU, barcode, kategori)\n2. Stock movement (in/out/adjust)\n3. Supplier management\n4. Purchase Order (PO)\n5. Low-stock alerts (reorder point)\n6. Daily/monthly stock report",
    },
    {
      key: "schema",
      title: "Database schema",
      body:
        "products(id, sku, name, category, barcode, cost, price, reorder_point, current_stock)\nsuppliers(id, name, contact, email, lead_time_days)\nstock_movements(id, product_id, type, qty, reason, ref_id, created_at)\npurchase_orders(id, supplier_id, status, total, created_at, received_at)\npo_items(id, po_id, product_id, qty, unit_cost)",
    },
    {
      key: "workflow",
      title: "Workflow logic",
      body:
        "1. Kasir scan barcode → input qty → stock_movements (type=out)\n2. Trigger: kalau current_stock < reorder_point → create alert\n3. Manager review alert → create PO\n4. PO terima → status=received → stock_movements (type=in)\n5. Cron harian → generate stock report",
    },
    {
      key: "integrations",
      title: "Integration plan",
      body:
        "• Barcode scanner (USB HID / camera-based)\n• WhatsApp — alert ke manager\n• Email — daily report ke owner\n• Optional: Moka/Loyverse POS sync",
    },
    {
      key: "acceptance",
      title: "Acceptance criteria",
      body:
        "✓ Scan barcode → stok terupdate <2 detik\n✓ Alert terkirim saat reorder point hit\n✓ PO bisa di-receive partial\n✓ Stock report exportable (CSV/PDF)\n✓ Audit trail per movement\n✓ Mobile-friendly buat kasir",
    },
  ],
  traePrompt: `Build "Minimarket Inventory" — a real-time stock management dashboard for small retail stores.

CORE GOAL
Track stock real-time, manage suppliers, auto-alert when stock approaches reorder point.

USERS
Owner, cashier, manager, (optional) supplier portal.

PAGES
1. /products — catalog with low-stock badge
2. /products/[id] — product detail + movement history
3. /pos — cashier mode (barcode scan, fast checkout)
4. /alerts — low-stock list, "Create PO" button
5. /purchase-orders — PO list + receive flow
6. /reports — daily/monthly stock + revenue
7. /suppliers — supplier CRUD

DATABASE SCHEMA (PostgreSQL)
products(id, sku, name, category, barcode, cost, price, reorder_point, current_stock)
suppliers(id, name, contact, email, lead_time_days)
stock_movements(id, product_id, type, qty, reason, ref_id, created_at)
purchase_orders(id, supplier_id, status, total, created_at, received_at)
po_items(id, po_id, product_id, qty, unit_cost)

WORKFLOW
- Barcode scan → stock_movements insert (type=out) → trigger update products.current_stock
- DB trigger: current_stock < reorder_point → insert alert + send WA
- PO receive → stock_movements (type=in) + update PO status
- Daily cron 23:00 → email report ke owner

INTEGRATIONS
WebUSB / camera barcode scanner, WhatsApp Cloud API, Resend (email)

STACK
Next.js 15, TypeScript, Tailwind, shadcn/ui, Drizzle ORM, PostgreSQL, NextAuth.

CONSTRAINTS
- Optimistic UI di /pos (offline-tolerant)
- current_stock dihitung via trigger, BUKAN aplikasi (avoid race)
- All movements immutable (audit trail)
- Mobile-first untuk /pos`,
};

const SUPPORT: Blueprint = {
  category: "support",
  emoji: "🎧",
  productName: "Helpdesk Lite",
  readinessScore: 80,
  readinessNote:
    "Ticket + priority + escalation jelas. Yang masih perlu: SLA policy detail dan integrasi channel (email vs WhatsApp vs both).",
  roi: {
    timeSaved: "~3 jam reply manual per agent per hari",
    revisionsAvoided: "Routing logic langsung baked",
    handoffSpeed: "Trae punya state machine + SLA timer",
  },
  sections: [
    {
      key: "summary",
      title: "Product summary",
      body:
        "Helpdesk multi-channel sederhana. Customer message dari email/WA masuk ke ticket queue, di-assign ke agent, dengan priority + escalation rules.",
    },
    {
      key: "users",
      title: "Target users",
      body:
        "• Customer — kirim ticket\n• Agent — reply ticket\n• Supervisor — assign, escalate, lihat SLA\n• Customer (self-service) — track ticket status",
    },
    {
      key: "modules",
      title: "Core modules",
      body:
        "1. Multi-channel ingest (email + WA)\n2. Ticket queue + priority\n3. Agent reply (rich text)\n4. Escalation rules (SLA-based)\n5. Canned responses\n6. Customer status portal",
    },
    {
      key: "schema",
      title: "Database schema",
      body:
        "tickets(id, customer_email, channel, subject, priority, status, agent_id, sla_due_at, created_at)\nmessages(id, ticket_id, author_type, author_id, body, attachments, created_at)\nagents(id, name, email, status, max_concurrent)\nsla_rules(id, priority, response_minutes, resolution_minutes)\ncanned_responses(id, agent_id, title, body)",
    },
    {
      key: "workflow",
      title: "Workflow logic",
      body:
        "1. Inbound email/WA → parse → create ticket\n2. Round-robin assign ke agent with status=available\n3. SLA timer start (priority-based)\n4. Agent reply → outbound via same channel\n5. SLA breach → auto-escalate ke supervisor + alert\n6. Customer mark resolved → close ticket",
    },
    {
      key: "integrations",
      title: "Integration plan",
      body:
        "• IMAP/Gmail API — email ingest\n• WhatsApp Cloud API — WA ingest + reply\n• Resend — outbound email\n• Slack — supervisor alert\n• Optional: Notion knowledge base lookup",
    },
    {
      key: "acceptance",
      title: "Acceptance criteria",
      body:
        "✓ Email/WA masuk → ticket terbuat <30 detik\n✓ Round-robin balance load antar agent\n✓ SLA timer akurat (priority-aware)\n✓ Escalation otomatis saat breach\n✓ Customer dapat link tracking\n✓ Canned response reuse",
    },
  ],
  traePrompt: `Build "Helpdesk Lite" — a multi-channel support ticket system (email + WhatsApp).

CORE GOAL
Customer messages from email/WA arrive as tickets, routed to agents with priority and SLA escalation.

USERS
Customer, agent, supervisor.

PAGES
1. /inbox — agent's ticket queue (priority sorted)
2. /tickets/[id] — thread view + reply composer
3. /supervisor — all tickets, SLA dashboard, escalations
4. /settings/sla — configure SLA per priority
5. /settings/canned — manage canned responses
6. /track/[token] — customer self-service status

DATABASE SCHEMA (PostgreSQL)
tickets(id, customer_email, channel, subject, priority, status, agent_id, sla_due_at, created_at)
messages(id, ticket_id, author_type, author_id, body, attachments, created_at)
agents(id, name, email, status, max_concurrent)
sla_rules(id, priority, response_minutes, resolution_minutes)
canned_responses(id, agent_id, title, body)

WORKFLOW
- Email IMAP poll every 60s → parse → create ticket
- WA webhook → create ticket
- Round-robin assign respecting agents.max_concurrent
- BullMQ delayed job for SLA → if no agent reply by sla_due_at → escalate
- Agent reply → send out via same channel (preserve threading)

INTEGRATIONS
Gmail API or IMAP, WhatsApp Cloud API, Resend, Slack webhooks

STACK
Next.js 15, TypeScript, Tailwind, shadcn/ui, Drizzle ORM, PostgreSQL, Redis + BullMQ, NextAuth.

CONSTRAINTS
- Email thread continuity via Message-ID header
- Idempotent webhook (dedup by external message id)
- Realtime UI updates via Server-Sent Events
- Mobile-friendly inbox`,
};

const MARKETPLACE: Blueprint = {
  category: "marketplace",
  emoji: "🛒",
  productName: "Niche Marketplace MVP",
  readinessScore: 76,
  readinessNote:
    "Listing + checkout + escrow jelas. Perlu dikonfirmasi: kategori niche-nya apa, escrow policy, dan dispute resolution flow.",
  roi: {
    timeSaved: "~10 jam riset marketplace template",
    revisionsAvoided: "Two-sided onboarding udah baked",
    handoffSpeed: "Trae punya skeleton lengkap day-1",
  },
  sections: [
    {
      key: "summary",
      title: "Product summary",
      body:
        "Marketplace MVP dua sisi (seller & buyer) dengan listing, search, checkout, dan escrow payment. Cocok untuk niche product (handmade, vintage, services).",
    },
    {
      key: "users",
      title: "Target users",
      body:
        "• Seller — list produk, manage order, payout\n• Buyer — browse, beli, review\n• Admin — moderasi listing, handle dispute",
    },
    {
      key: "modules",
      title: "Core modules",
      body:
        "1. Two-sided onboarding\n2. Listing CRUD + media upload\n3. Search + filter\n4. Cart + checkout (escrow)\n5. Order management\n6. Review & rating\n7. Dispute resolution",
    },
    {
      key: "schema",
      title: "Database schema",
      body:
        "users(id, email, role, kyc_status)\nshops(id, owner_id, name, slug, payout_account)\nlistings(id, shop_id, title, description, price, stock, status)\nlisting_media(id, listing_id, url, position)\norders(id, buyer_id, shop_id, total, status, created_at)\norder_items(id, order_id, listing_id, qty, unit_price)\nescrow(id, order_id, amount, status, released_at)\nreviews(id, order_id, rating, body, created_at)",
    },
    {
      key: "workflow",
      title: "Workflow logic",
      body:
        "1. Buyer checkout → escrow hold (Stripe/Midtrans)\n2. Seller receive order notif → mark shipped + tracking\n3. Buyer mark received → escrow release ke seller (minus fee)\n4. Auto-release H+7 setelah delivered kalau no dispute\n5. Dispute → admin review → refund/release decision",
    },
    {
      key: "integrations",
      title: "Integration plan",
      body:
        "• Stripe Connect / Midtrans Marketplace — escrow + payout\n• Resend — order emails\n• Cloudinary / R2 — media storage\n• Algolia / Postgres FTS — search\n• Optional: shipping API (JNE/Lalamove)",
    },
    {
      key: "acceptance",
      title: "Acceptance criteria",
      body:
        "✓ Seller onboard + KYC <10 menit\n✓ Listing live <2 menit\n✓ Checkout success rate >95%\n✓ Escrow hold + release otomatis\n✓ Search response <300ms\n✓ Dispute terselesaikan dalam SLA",
    },
  ],
  traePrompt: `Build "Niche Marketplace MVP" — a two-sided marketplace with escrow checkout.

CORE GOAL
Sellers list niche products, buyers checkout with escrow protection, admin moderates.

USERS
Seller, buyer, admin.

PAGES
1. / — search + featured listings
2. /search?q= — filter sidebar + results grid
3. /listings/[id] — listing detail + buy button
4. /shop/[slug] — seller storefront
5. /seller/dashboard — orders, listings, payout
6. /buyer/orders — order history + dispute
7. /admin — moderation queue, disputes

DATABASE SCHEMA (PostgreSQL)
users(id, email, role, kyc_status)
shops(id, owner_id, name, slug, payout_account)
listings(id, shop_id, title, description, price, stock, status)
listing_media(id, listing_id, url, position)
orders(id, buyer_id, shop_id, total, status, created_at)
order_items(id, order_id, listing_id, qty, unit_price)
escrow(id, order_id, amount, status, released_at)
reviews(id, order_id, rating, body, created_at)

WORKFLOW
- Checkout → Stripe Connect destination charge with manual transfer
- Seller mark shipped + tracking number
- Buyer mark received → release escrow → payout to seller (minus 5% fee)
- Cron H+7: auto-release if delivered status & no dispute
- Dispute → 48h admin review → refund OR release

INTEGRATIONS
Stripe Connect (escrow), Resend, Cloudinary/R2, Postgres FTS (or Algolia)

STACK
Next.js 15, TypeScript, Tailwind, shadcn/ui, Drizzle ORM, PostgreSQL, NextAuth, Stripe Connect, BullMQ.

CONSTRAINTS
- All money flows through escrow (no direct seller payment)
- KYC required before seller can withdraw
- Image upload max 10MB, auto-resize
- SEO: server-render listing pages with structured data`,
};

const CUSTOM: Blueprint = {
  category: "custom",
  emoji: "✨",
  productName: "Your Custom App",
  readinessScore: 55,
  readinessNote:
    "Ide ini terlalu umum buat fit ke template yang udah kita kenal. TACO akan generate blueprint general — tapi perlu beberapa pertanyaan klarifikasi sebelum di-ship ke Trae.",
  roi: {
    timeSaved: "~3 jam scoping",
    revisionsAvoided: "Pertanyaan klarifikasi ngumpulin requirement upfront",
    handoffSpeed: "Trae nggak akan rebuild karena spec berubah",
  },
  sections: [
    {
      key: "summary",
      title: "Product summary",
      body:
        "Custom web application — TACO mendeteksi ide ini unik dan butuh klarifikasi tambahan sebelum generate spec yang precise.",
    },
    {
      key: "users",
      title: "Target users (perlu konfirmasi)",
      body:
        "• Primary user — siapa user inti?\n• Secondary user — siapa yang juga akses?\n• Admin role — apakah perlu role admin terpisah?",
    },
    {
      key: "modules",
      title: "Likely core modules",
      body:
        "1. Auth (email + password)\n2. CRUD entitas utama\n3. List + detail view\n4. Search/filter dasar\n5. Settings + profile\n6. Notification dasar",
    },
    {
      key: "schema",
      title: "Suggested schema scaffold",
      body:
        "users(id, email, name, role, created_at)\n<main_entity>(id, owner_id, ...)\n<related_entity>(id, <main_entity>_id, ...)\nactivities(id, actor_id, action, target_type, target_id, created_at)",
    },
    {
      key: "workflow",
      title: "Workflow questions",
      body:
        "• Apa state utama entitas? (draft, active, archived?)\n• Siapa yang trigger state change?\n• Apakah ada notification eksternal? (email/WA)\n• Ada permission per role yang beda?",
    },
    {
      key: "missing",
      title: "Missing questions",
      body:
        "1. App type yang lebih spesifik? (productivity, social, B2B, B2C, internal tool?)\n2. Target users — quantify (10 user? 10k?)\n3. Data sensitivity — perlu audit log atau enkripsi at-rest?\n4. Integrasi pihak ketiga yang wajib?\n5. Monetisasi (free, subscription, transaction fee)?",
    },
    {
      key: "acceptance",
      title: "Default acceptance criteria",
      body:
        "✓ Auth flow lengkap (signup, login, forgot)\n✓ CRUD entitas utama\n✓ Responsive mobile-first\n✓ Dasar audit log\n✓ Error handling user-friendly",
    },
  ],
  traePrompt: `Build a custom web application. Before Trae starts coding, please answer the missing questions below to refine the spec.

USER'S RAW IDEA
[user's submitted text goes here]

LIKELY SCAFFOLD (Trae can refine)
- Next.js 15 + TypeScript + Tailwind + shadcn/ui
- Drizzle ORM + PostgreSQL
- NextAuth (email + password)
- Server Actions for mutations
- Mobile-first responsive

OPEN QUESTIONS (please clarify before deep implementation)
1. Is this a productivity tool, social app, B2B SaaS, B2C, or internal tool?
2. How many concurrent users expected? (impacts caching strategy)
3. Is data sensitive enough to need audit log / encryption at rest?
4. Required third-party integrations? (payment, email, chat, file storage)
5. Monetization model? (free, subscription, per-transaction fee)
6. Mobile app needed eventually, or web-only?

ONCE ANSWERED
Generate a refined blueprint and confirm with the user before scaffolding.`,
};

export const LIBRARY: Record<BlueprintCategory, Blueprint> = {
  crm: CRM,
  booking: BOOKING,
  inventory: INVENTORY,
  support: SUPPORT,
  marketplace: MARKETPLACE,
  custom: CUSTOM,
};

const KEYWORDS: Record<Exclude<BlueprintCategory, "custom">, RegExp[]> = {
  crm: [
    /\bcrm\b/i,
    /\blead\b/i,
    /sales pipeline/i,
    /follow[\s-]?up/i,
    /deal pipeline/i,
    /agensi/i,
    /agency/i,
  ],
  booking: [
    /booking/i,
    /appointment/i,
    /jadwal/i,
    /klinik/i,
    /clinic/i,
    /reservasi/i,
    /reservation/i,
    /\bjanji\b/i,
    /dokter/i,
  ],
  inventory: [
    /inventory/i,
    /inventori/i,
    /stok/i,
    /\bstock\b/i,
    /minimarket/i,
    /toko/i,
    /gudang/i,
    /warehouse/i,
    /supplier/i,
  ],
  support: [
    /support/i,
    /helpdesk/i,
    /ticket/i,
    /tiket/i,
    /complaint/i,
    /keluhan/i,
    /\bcs\b/i,
    /customer service/i,
  ],
  marketplace: [
    /marketplace/i,
    /\bshop\b/i,
    /seller/i,
    /buyer/i,
    /e-?commerce/i,
    /\bjual\b/i,
    /\btoko online/i,
    /escrow/i,
  ],
};

export function matchCategory(idea: string): BlueprintCategory {
  for (const [cat, patterns] of Object.entries(KEYWORDS) as [
    Exclude<BlueprintCategory, "custom">,
    RegExp[]
  ][]) {
    if (patterns.some((p) => p.test(idea))) return cat;
  }
  return "custom";
}

export function getBlueprint(idea: string): Blueprint {
  const cat = matchCategory(idea);
  const bp = LIBRARY[cat];
  if (cat === "custom") {
    return {
      ...bp,
      traePrompt: bp.traePrompt.replace(
        "[user's submitted text goes here]",
        idea.trim() || "(user did not provide an idea description)"
      ),
    };
  }
  return bp;
}

export const SAMPLE_PROMPTS = [
  "CRM ringan buat agensi kecil — kelola leads, deal stages, follow-up reminder, forecast revenue.",
  "Booking dokter klinik online dengan QRIS payment dan reminder WhatsApp H-1.",
  "Inventory dashboard untuk minimarket — track stok real-time, auto-alert reorder.",
  "Helpdesk multi-channel — email + WA masuk jadi ticket, SLA escalation otomatis.",
  "Marketplace MVP buat seller handmade — listing, escrow checkout, review.",
  "App internal HR buat track cuti karyawan + approval flow.",
];

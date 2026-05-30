/**
 * Tiny i18n dictionary for the landing page (ID / EN).
 * Stored client-side in localStorage under `tanpacoding.lang`.
 */

export type Lang = "id" | "en";

export const DICT = {
  // Top nav
  nav_login: { id: "Masuk", en: "Login" },
  nav_signup: { id: "Daftar gratis", en: "Sign up free" },
  nav_no_account: { id: "Belum punya akun?", en: "No account yet?" },
  nav_have_account: { id: "Sudah punya akun?", en: "Have an account?" },

  // Hackathon banner
  hackathon_badge: {
    id: "🏆 Hackathon Trae · Indonesia 2026",
    en: "🏆 Trae Hackathon · Indonesia 2026",
  },
  hackathon_close: { id: "Tutup", en: "Dismiss" },

  // Hero
  hero_pill: {
    id: "Enterprise · v1 · planning layer untuk Trae",
    en: "Enterprise · v1 · planning layer for Trae",
  },
  hero_title_a: { id: "Ide aplikasi kamu,", en: "Your app idea," },
  hero_title_taco: { id: "direncanakan TACO", en: "planned by TACO" },
  hero_title_b: { id: "Dibangun", en: "Built by" },
  hero_title_trae: { id: "Trae", en: "Trae" },

  hero_subtitle: {
    id: "TanpaCoding bukan saingan Trae. TanpaCoding mempersiapkan Trae dengan blueprint produk lengkap: spesifikasi, UI, schema database, workflow, dan build prompt yang langsung dapat dipaste — agar setiap engineering hour terpakai pada implementasi, bukan klarifikasi.",
    en: "TanpaCoding does not compete with Trae. TanpaCoding feeds Trae structured product blueprints — specification, UI, database schema, workflow, and a ready-to-paste build prompt — so every engineering hour is spent on implementation, not clarification.",
  },

  // Form
  form_status: { id: "siaga, siap memasak", en: "idle, ready to cook" },
  form_question: {
    id: "Mau bikin aplikasi apa?",
    en: "What do you want to build?",
  },
  form_kbd_hint: { id: "untuk masak", en: "to cook" },
  form_cta_cook: { id: "Buat blueprint", en: "Cook the blueprint" },
  form_cta_cooking: { id: "TACO sedang memasak…", en: "TACO is cooking…" },
  form_chips_label: { id: "coba:", en: "try:" },

  // Result
  result_label: { id: "Blueprint TACO", en: "TACO blueprint" },
  result_readiness: { id: "Trae-readiness", en: "Trae-readiness" },
  result_what_taco_sees: { id: "yang TACO lihat", en: "what TACO sees" },
  result_your_idea: { id: "ide kamu", en: "your idea" },
  result_writing_next: { id: "menulis bagian berikutnya…", en: "writing next section…" },
  result_time_saved: { id: "waktu hemat", en: "time saved" },
  result_revisions: { id: "revisi terhindari", en: "revisions avoided" },
  result_handoff: { id: "kecepatan handoff", en: "handoff speed" },
  result_copy: { id: "Salin Trae build prompt", en: "Copy the Trae build prompt" },
  result_copied: {
    id: "Tersalin ke clipboard — paste ke Trae →",
    en: "Copied to clipboard — paste in Trae →",
  },
  result_save_unlimited: {
    id: "Simpan & generate tanpa batas →",
    en: "Save & generate unlimited →",
  },
  result_new_idea: { id: "↺ ide baru", en: "↺ new idea" },
  result_footer: {
    id: "🌮 dimasak TACO · 🛠 dibangun Trae",
    en: "🌮 cooked by TACO · 🛠 built by Trae",
  },

  // Made-for-Trae strip
  strip_built_to_feed: { id: "Dibangun untuk", en: "Built to feed" },
  strip_not_replace: { id: "Bukan untuk menggantikan.", en: "Not to replace it." },
  strip_caption: {
    id: "TACO merencanakan. Trae membangun. Kamu mengirim.",
    en: "TACO plans. Trae builds. You ship.",
  },

  // How it works
  how_label: { id: "cara kerjanya", en: "how it works" },
  how_title: {
    id: "Dari ide ke Trae-ready dalam 3 langkah.",
    en: "From messy idea to Trae-ready in 3 steps.",
  },
  step1_title: { id: "Jelaskan dengan bahasa biasa", en: "Describe in plain language" },
  step1_body: {
    id: "Ketik ide aplikasi seperti kamu cerita ke kolega. Bahasa Indonesia atau Inggris — TACO mengerti.",
    en: "Write your app idea like you're explaining it to a colleague. Indonesian or English — TACO understands.",
  },
  step2_title: { id: "TACO merencanakannya", en: "TACO plans it" },
  step2_body: {
    id: "TACO menyusun product summary, user roles, database schema, workflow, integrasi, acceptance criteria, ROI estimate, dan readiness score.",
    en: "TACO drafts the product summary, user roles, database schema, workflow, integrations, acceptance criteria, ROI estimate, and readiness score.",
  },
  step3_title: { id: "Salin ke Trae", en: "Copy to Trae" },
  step3_body: {
    id: "Satu klik untuk menyalin build prompt terstruktur. Paste ke Trae. Trae yang membangun aplikasinya.",
    en: "One click copies the structured build prompt. Paste into Trae. Trae builds the application.",
  },

  // Blueprint layers
  layers_label: { id: "isi blueprint", en: "the blueprint" },
  layers_title: {
    id: "Setiap blueprint mencakup 8+ lapisan thinking.",
    en: "Every blueprint covers 8+ layers of thinking.",
  },
  layers_subtitle: {
    id: "Bukan basa-basi satu paragraf. Ini struktur yang langsung dapat Trae kerjakan.",
    en: "Not a one-paragraph summary. It's structure Trae can act on immediately.",
  },

  // Before / After
  why_label: { id: "kenapa butuh planning layer", en: "why a planning layer" },
  why_title_a: { id: "Trae membangun aplikasi hebat.", en: "Trae builds great apps." },
  why_title_b: { id: "Kalau diberi spesifikasi hebat.", en: "When fed great specs." },
  without_taco: { id: "Tanpa TACO", en: "Without TACO" },
  with_taco: { id: "Dengan TACO", en: "With TACO" },

  // FAQ
  faq_label: { id: "FAQ", en: "FAQ" },
  faq_title: {
    id: "Pertanyaan yang sering muncul.",
    en: "Questions that always come up.",
  },

  // Footer CTA
  cta_title: {
    id: "Satu blueprint dari Trae.",
    en: "One blueprint away from Trae.",
  },
  cta_body: {
    id: "Coba TACO sekarang — gratis, tanpa registrasi. Atau buat akun untuk menyimpan blueprint dan generasi tanpa batas.",
    en: "Try TACO right now — free, no signup required. Or create an account to save blueprints and unlock unlimited generation.",
  },
  cta_cook: { id: "Buat blueprint sekarang", en: "Cook a blueprint" },
  cta_signup: { id: "Daftar gratis", en: "Sign up free" },

  // Footer
  footer_tagline: {
    id: "TanpaCoding · planning layer untuk Trae",
    en: "TanpaCoding · planning layer for Trae",
  },
} as const;

export type DictKey = keyof typeof DICT;

export const LAYERS_I18N = [
  {
    key: "summary",
    title: { id: "Product summary", en: "Product summary" },
    body: { id: "Satu paragraf yang membingkai produknya.", en: "One paragraph that frames the product." },
  },
  {
    key: "roles",
    title: { id: "User roles", en: "User roles" },
    body: { id: "Siapa penggunanya, dengan permission apa.", en: "Who uses it, with which permissions." },
  },
  {
    key: "schema",
    title: { id: "Database schema", en: "Database schema" },
    body: { id: "Tabel, kolom, dan relasi — siap di-migrate.", en: "Tables, columns, relations — ready to migrate." },
  },
  {
    key: "workflow",
    title: { id: "Workflow logic", en: "Workflow logic" },
    body: { id: "Aturan bisnis langkah-demi-langkah.", en: "Step-by-step business rules." },
  },
  {
    key: "integrations",
    title: { id: "Integration plan", en: "Integration plan" },
    body: { id: "Pihak ketiga: payment, email, WA, dll.", en: "Third-party: payment, email, WA, etc." },
  },
  {
    key: "acceptance",
    title: { id: "Acceptance criteria", en: "Acceptance criteria" },
    body: { id: "Definition of done yang testable.", en: "Definition of done — testable." },
  },
  {
    key: "roi",
    title: { id: "ROI estimate", en: "ROI estimate" },
    body: { id: "Hitungan kasar saving waktu dan revisi.", en: "Rough estimate of time and revisions saved." },
  },
  {
    key: "prompt",
    title: { id: "Trae build prompt", en: "Trae build prompt" },
    body: { id: "Payload final untuk dipaste ke Trae.", en: "Final payload to paste into Trae." },
  },
];

export const NEGATIVES_I18N = [
  {
    id: "Ide dijelaskan ulang 3-5 kali ke AI.",
    en: "Ideas re-explained 3-5 times to the AI.",
  },
  {
    id: "Trae membangun sesuatu yang mirip — tapi tidak tepat.",
    en: "Trae builds something close — but not right.",
  },
  {
    id: "Setiap revisi user mengakibatkan rebuild dari awal.",
    en: "Every user revision triggers a rebuild from scratch.",
  },
  {
    id: "Schema, workflow, integrasi baru dipikirkan saat implementasi.",
    en: "Schema, workflow, and integrations get figured out mid-implementation.",
  },
  {
    id: "Founder kehilangan waktu menjadi spec writer setiap hari.",
    en: "Founders waste hours acting as full-time spec writers.",
  },
];

export const POSITIVES_I18N = [
  {
    id: "Ide ditulis sekali, TACO yang menstruktur.",
    en: "Idea written once, TACO does the structuring.",
  },
  {
    id: "Trae menerima build prompt yang presisi dan lengkap.",
    en: "Trae receives a precise, complete build prompt.",
  },
  {
    id: "Schema, workflow, integrasi sudah jelas pada day-0.",
    en: "Schema, workflow, integrations are clear on day-0.",
  },
  {
    id: "Readiness score menunjukkan apa yang masih perlu klarifikasi.",
    en: "Readiness score surfaces what still needs clarification.",
  },
  {
    id: "Founder fokus pada validasi pasar, bukan spec writing.",
    en: "Founders focus on market validation, not spec writing.",
  },
];

export const FAQS_I18N = [
  {
    q: {
      id: "Apakah TanpaCoding menggantikan Trae?",
      en: "Does TanpaCoding replace Trae?",
    },
    a: {
      id: "Tidak. TanpaCoding adalah planning layer. TACO menghasilkan blueprint. Trae yang membangun aplikasinya. Kamu memerlukan keduanya — output TanpaCoding tanpa Trae hanya berupa spesifikasi, bukan aplikasi jadi.",
      en: "No. TanpaCoding is a planning layer. TACO generates the blueprint. Trae builds the application. You need both — TanpaCoding output without Trae is a spec, not an app.",
    },
  },
  {
    q: {
      id: "Apakah bisa digunakan tanpa Trae?",
      en: "Can it be used without Trae?",
    },
    a: {
      id: "Bisa, namun tidak optimal. Output TACO dirancang sesuai konvensi Trae. Paste ke AI lain (Cursor, Lovable, dll.) tetap berjalan, namun tidak menghasilkan implementasi sebaik Trae.",
      en: "Yes, but suboptimal. TACO output is shaped around Trae's conventions. Pasting into other AIs (Cursor, Lovable, etc.) still works, but the implementation quality is not the same as with Trae.",
    },
  },
  {
    q: {
      id: "Bahasa apa saja yang didukung?",
      en: "Which languages are supported?",
    },
    a: {
      id: "Bahasa Indonesia dan Inggris, terdeteksi otomatis. Tulis Indonesia, TACO menjawab Indonesia. Tulis Inggris, mendapat Inggris. Build prompt akhir selalu dalam Inggris agar optimal untuk Trae.",
      en: "Indonesian and English, auto-detected. Write in Indonesian, TACO replies in Indonesian. Write in English, get English. The final build prompt is always in English for optimal Trae results.",
    },
  },
  {
    q: {
      id: "Berapa biayanya?",
      en: "How much does it cost?",
    },
    a: {
      id: "Gratis untuk demo anonim. Akun gratis: generasi tanpa batas, history blueprint, dan editing. Tier enterprise dengan SLA dan instance privat tersedia atas permintaan.",
      en: "Free for the anonymous demo. Free account: unlimited generation, blueprint history, and editing. Enterprise tier with SLA and a private instance is available on request.",
    },
  },
  {
    q: {
      id: "Apakah data ide kami aman?",
      en: "Is our idea data safe?",
    },
    a: {
      id: "Demo anonim: blueprint dihasilkan dari template lokal — ide tidak dikirim ke layanan eksternal. Akun terdaftar: TACO Agent berjalan di runtime privat TanpaCoding, terisolasi per organisasi — data ide kamu tidak tersentuh pihak ketiga.",
      en: "Anonymous demo: blueprints are produced from local templates — your idea never reaches an external service. Signed-in accounts: TACO Agent runs on TanpaCoding's private runtime, isolated per organization — your idea data never touches a third party.",
    },
  },
];

/**
 * Sample prompts shown as rotating placeholder / chips. Bilingual.
 */
export const SAMPLES_I18N = {
  id: [
    "CRM ringan untuk agensi kecil — kelola leads, deal stage, follow-up, forecast revenue bulanan.",
    "Sistem booking dokter klinik dengan QRIS dan reminder WhatsApp H-1.",
    "Dashboard inventori minimarket — stok real-time, auto-alert reorder.",
    "Helpdesk multi-channel — email + WA jadi tiket, SLA escalation otomatis.",
    "Marketplace MVP untuk seller handmade — listing, escrow checkout, review.",
    "Internal HR untuk track cuti karyawan + approval flow.",
  ],
  en: [
    "Lean CRM for small agencies — manage leads, deal stages, follow-ups, monthly revenue forecast.",
    "Clinic doctor booking with QRIS payment and 1-day-ahead WhatsApp reminders.",
    "Convenience-store inventory dashboard — real-time stock, auto reorder alerts.",
    "Multi-channel helpdesk — email + WA become tickets with automatic SLA escalation.",
    "Marketplace MVP for handmade sellers — listings, escrow checkout, reviews.",
    "Internal HR app to track employee leave + approval workflow.",
  ],
};

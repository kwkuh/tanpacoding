# TanpaCoding 🌮

**The planning layer for Trae.**
TACO Agent turns plain-language app ideas into Trae-ready blueprints — spec, UI plan, database schema, workflow, integrations, acceptance criteria, ROI estimate, and a ready-to-paste build prompt for Trae.

> Idea in. Trae-ready blueprint out.

Live: https://tanpacoding.com

---

## Why

Trae builds great apps when fed great specs. Most teams send Trae vague ideas, then iterate 3–5 times because the spec was implicit. TanpaCoding closes that loop: TACO writes the spec; Trae builds the app; you ship.

We do not compete with Trae. We feed Trae.

## Features

- **TACO Agent chat** — bilingual (Indonesia + English) AI product planner that asks the right clarifying questions before scoping.
- **Blueprint Library** — every plan saved, browsable, copyable.
- **One-click Trae handoff** — copy a structured build prompt directly into Trae, with handoff audit trail.
- **ROI dashboard** — track blueprints generated, hours saved, revision cycles avoided, and Trae handoffs per blueprint.
- **Team workspace** — PM, Designer, Engineer collaborate around the same blueprint.
- **Enterprise-ready** — private TACO runtime, isolated per organization, no third-party data sharing.

## Stack

- Next.js 16 (App Router) + React 19 + TypeScript
- Tailwind CSS 4 + Radix UI primitives + lucide-react
- PostgreSQL + better-sqlite3 (auth + persistence)
- Drizzle ORM

## Local dev

```bash
pnpm install
cp .env.example .env  # fill in TACO_LLM_* and DATABASE_URL
pnpm dev
```

## Hackathon

Submitted to **Hackathon Trae · Indonesia 2026** — Productivity Enhancement track.

## License

MIT

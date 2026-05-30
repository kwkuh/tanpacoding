# Changelog

All notable changes to Anton.Bot are documented here.
Format loosely follows [Keep a Changelog](https://keepachangelog.com/).

## [3.0.0] — 2026-05-19 · "Tri-Agent Arena"

The headline release. Anton.Bot is no longer a single chat — it's an arena
where one prompt runs against three agents at once.

### Added
- **Tri-Agent Arena** — one prompt fans out in parallel to **Anton ·
  OpenClaw · Hermes**. Three live response streams, side by side, in one view.
- **All free** — every agent, unlimited, no lock-in, no credit card.
- **Lane controls** — enable/disable any agent per run; live status LED
  (queued / streaming / done / error); per-lane latency meter; one-click
  copy per answer.
- **Turn history** — every prompt becomes a divider with its three answers
  preserved; scroll back through previous runs in a session.
- **Command bar** — monospace composer. `Enter` fans out, `Shift+Enter`
  newline, single action aborts all lanes.
- **Production engine** — all three agents run a full production model
  (not a demo), tuned per persona for distinct voice and cadence.
- **Sidebar runs** — sessions are now multi-agent "runs"; rename, pin,
  delete with confirmation; grouped by recency.
- **Keyboard shortcuts** — ⌘K new run, ⌘/ focus composer, ⌘B sidebar,
  ⌘, settings.

### Changed
- **Total visual redesign** to a *command-deck* aesthetic: monospace
  typography, bold futuristic display type, engineering-grid canvas,
  per-lane accent system (amber / cyan / violet), scanline texture.
- Core rewritten lean: state store reduced from ~1,126 LoC to ~200 LoC
  (Zustand), chat surface split from an 817-LoC monolith into modular
  components. Build time ~12s.
- Friendlier error copy with a working **retry** action on any failed lane.

### Fixed
- Client-side exception on load for users with older local data — added
  persisted-state migration + deep-merge so pre-deck storage shapes
  (missing `turns` / `lanesEnabled`) no longer crash the app.
- Cookie banner no longer overlaps the composer.

### Infrastructure
- `app.anton.bot` now served by the Anton.Bot Next.js app (Next 16,
  React 19, Tailwind 4). Legacy UI archived under `src/_legacy/`.
- Rollback path retained (previous reverse-proxy config backed up).

---

## [2.0.0] — 2026-05-12 · Dashboard rebuild (superseded)

Interim rebuilds, replaced by 3.0.0 the same cycle.

### Added
- Modular dashboard: sidebar with recency-grouped sessions, agent picker,
  session settings drawer, settings dialog, keyboard shortcuts.
- SSE streaming chat with stop, copy, regenerate, delete.

### Changed
- Migrated off the legacy embedded chat container to a native Next.js
  dashboard.
- Iterated through dark-glass and light "calm" design systems before
  landing on the 3.0 command-deck direction.

### Fixed
- Stale auth/session edge cases on the new dashboard route.

---

## [1.x] — pre-2026-05-11 (legacy)

Single-agent embedded chat. Archived; retained for reference only.

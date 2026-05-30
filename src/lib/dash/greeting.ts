// Time-aware greeting (local device time). Indonesian time-of-day bands
// with a rotating multilingual hello. Pure + deterministic per minute.

export type GreetBand =
  | "dini-hari"
  | "pagi"
  | "siang"
  | "sore"
  | "malam";

export interface Greeting {
  band: GreetBand;
  /** "Selamat pagi" */
  idText: string;
  /** Rotating hello: Hello / Hola / Halo / Hai / Bonjour */
  hello: string;
  /** Contextual emoji for the band */
  emoji: string;
  /** Short vibe line */
  sub: string;
}

const HELLOS = ["Hello", "Hola", "Halo", "Hai", "Bonjour", "Ciao"];

const BANDS: Record<
  GreetBand,
  { id: string; emoji: string; sub: string }
> = {
  "dini-hari": {
    id: "Selamat dini hari",
    emoji: "🌙",
    sub: "Burning the midnight oil — let's make it count.",
  },
  pagi: {
    id: "Selamat pagi",
    emoji: "🌅",
    sub: "Fresh start. What are we shipping today?",
  },
  siang: {
    id: "Selamat siang",
    emoji: "☀️",
    sub: "Midday momentum — keep it rolling.",
  },
  sore: {
    id: "Selamat sore",
    emoji: "🌇",
    sub: "Golden hour. Let's wrap something great.",
  },
  malam: {
    id: "Selamat malam",
    emoji: "🌌",
    sub: "Quiet hours, deep work.",
  },
};

export function bandFor(hour: number): GreetBand {
  if (hour < 4) return "dini-hari";
  if (hour < 11) return "pagi";
  if (hour < 15) return "siang";
  if (hour < 18) return "sore";
  return "malam";
}

export function getGreeting(d: Date = new Date()): Greeting {
  const band = bandFor(d.getHours());
  const meta = BANDS[band];
  // Stable per-minute rotation so it feels alive but not jittery.
  const idx =
    (d.getFullYear() + d.getMonth() + d.getDate() + d.getHours() + d.getMinutes()) %
    HELLOS.length;
  return {
    band,
    idText: meta.id,
    hello: HELLOS[idx],
    emoji: meta.emoji,
    sub: meta.sub,
  };
}

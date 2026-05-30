"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { DICT, type DictKey, type Lang } from "./i18n";

interface Ctx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (k: DictKey) => string;
}

const LangCtx = createContext<Ctx | null>(null);

const STORAGE_KEY = "tanpacoding.lang";

function detectInitialLang(): Lang {
  if (typeof window === "undefined") return "id";
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "id" || saved === "en") return saved;
  } catch {}
  // Default to ID for Indonesian audience
  if (typeof navigator !== "undefined") {
    const n = navigator.language?.toLowerCase() || "";
    if (n.startsWith("en")) return "en";
  }
  return "id";
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("id");

  useEffect(() => {
    setLangState(detectInitialLang());
  }, []);

  function setLang(l: Lang) {
    setLangState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {}
  }

  function t(k: DictKey): string {
    return DICT[k][lang];
  }

  return (
    <LangCtx.Provider value={{ lang, setLang, t }}>{children}</LangCtx.Provider>
  );
}

export function useLang(): Ctx {
  const ctx = useContext(LangCtx);
  if (!ctx) {
    // Fallback (e.g. during SSR before provider mounts) — always return Indonesian.
    return {
      lang: "id",
      setLang: () => {},
      t: (k: DictKey) => DICT[k]["id"],
    };
  }
  return ctx;
}

export function LangSwitch() {
  const { lang, setLang } = useLang();
  return (
    <div className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.04] p-0.5 text-[11px] font-mono">
      {(["id", "en"] as Lang[]).map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={`px-2.5 py-0.5 rounded-full uppercase tracking-widest transition-colors ${
            lang === l
              ? "bg-white text-black"
              : "text-white/60 hover:text-white"
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

/**
 * Hackathon Trae announcement banner.
 * Dismissible — preference stored in localStorage.
 */
export function HackathonPopup() {
  const { t, lang } = useLang();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem("tanpacoding.hackathon-dismissed")) {
        setOpen(true);
      }
    } catch {
      setOpen(true);
    }
  }, []);

  if (!open) return null;

  function dismiss() {
    setOpen(false);
    try {
      localStorage.setItem("tanpacoding.hackathon-dismissed", "1");
    } catch {}
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 max-w-sm">
      <div className="relative rounded-2xl border border-[#ff5a36]/40 bg-[#0d0d0e]/95 shadow-[0_20px_60px_-10px_rgba(255,90,54,0.4)] backdrop-blur-xl p-4">
        <div className="absolute -top-px left-4 right-4 h-px bg-gradient-to-r from-transparent via-[#ff5a36] to-transparent" />
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-widest text-[#ff5a36] mb-1">
              {t("hackathon_badge")}
            </div>
            <div className="text-sm text-white font-semibold leading-snug">
              {lang === "id"
                ? "TanpaCoding adalah submission resmi untuk Hackathon Trae."
                : "TanpaCoding is an official submission for the Trae Hackathon."}
            </div>
            <p className="text-xs text-white/60 mt-1.5 leading-relaxed">
              {lang === "id"
                ? "Demo siap di-juri — coba form di atas atau buat akun gratis."
                : "Judge-ready demo — try the form above or create a free account."}
            </p>
          </div>
          <button
            onClick={dismiss}
            aria-label={t("hackathon_close")}
            className="text-white/40 hover:text-white text-xl leading-none -mt-1"
          >
            ×
          </button>
        </div>
      </div>
    </div>
  );
}

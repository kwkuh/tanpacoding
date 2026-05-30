"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ArrowRight,
  Check,
  Copy,
  Loader2,
  Sparkles,
  CircleCheck,
} from "lucide-react";
import type { Blueprint } from "@/lib/landing/blueprint-library";
import { SAMPLES_I18N } from "@/lib/landing/i18n";
import { useLang } from "@/lib/landing/lang-provider";

/**
 * The showpiece form on the landing page.
 *
 * - Single jumbo textarea + rotating sample chips
 * - On submit → POST /api/blueprint → typewriter-stream the result
 * - Ends with a big [Copy to Trae] CTA + auth nudge
 */
export function VibeForm() {
  const { lang, t } = useLang();
  const SAMPLE_PROMPTS = SAMPLES_I18N[lang];
  const [idea, setIdea] = useState("");
  const [phase, setPhase] = useState<"idle" | "cooking" | "done">("idle");
  const [blueprint, setBlueprint] = useState<Blueprint | null>(null);
  const [revealedSections, setRevealedSections] = useState(0);
  const [showCopied, setShowCopied] = useState(false);
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  // Rotate placeholder every 3.5s when idle and idea is empty
  useEffect(() => {
    if (phase !== "idle" || idea.trim()) return;
    const t = setInterval(() => {
      setPlaceholderIdx((i) => (i + 1) % SAMPLE_PROMPTS.length);
    }, 3500);
    return () => clearInterval(t);
  }, [phase, idea]);

  // Auto-grow textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 280)}px`;
  }, [idea]);

  // Progressive section reveal once blueprint loaded
  useEffect(() => {
    if (!blueprint) return;
    setRevealedSections(0);
    const total = blueprint.sections.length;
    let i = 0;
    const tick = () => {
      i += 1;
      setRevealedSections(i);
      if (i < total) setTimeout(tick, 480);
    };
    setTimeout(tick, 350);
  }, [blueprint]);

  // Scroll into view when result appears
  useEffect(() => {
    if (phase === "done" && resultRef.current) {
      resultRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [phase]);

  async function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = idea.trim();
    if (!trimmed || phase === "cooking") return;
    setPhase("cooking");
    setBlueprint(null);

    // Minimum 1.4s loading so the chef-cooking moment is felt
    const [res] = await Promise.all([
      fetch("/api/blueprint", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idea: trimmed }),
      }),
      new Promise((r) => setTimeout(r, 1400)),
    ]);

    if (!res.ok) {
      setPhase("idle");
      alert("TACO gagal masak blueprint. Coba lagi.");
      return;
    }
    const data = await res.json();
    setBlueprint(data.blueprint);
    setPhase("done");
  }

  function useSample(idx: number) {
    const sample = SAMPLE_PROMPTS[idx];
    setIdea(sample);
    setPlaceholderIdx(idx);
    textareaRef.current?.focus();
  }

  function resetForm() {
    setPhase("idle");
    setBlueprint(null);
    setIdea("");
  }

  async function copyTraePrompt() {
    if (!blueprint) return;
    await navigator.clipboard.writeText(blueprint.traePrompt);
    setShowCopied(true);
    setTimeout(() => setShowCopied(false), 2200);
  }

  if (phase === "done" && blueprint) {
    return (
      <BlueprintResult
        ref={resultRef}
        blueprint={blueprint}
        idea={idea}
        revealedSections={revealedSections}
        onCopy={copyTraePrompt}
        onReset={resetForm}
        showCopied={showCopied}
      />
    );
  }

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-3xl mx-auto">
      <div className="relative">
        {/* Gradient glow behind the card */}
        <div className="absolute -inset-px rounded-[28px] bg-gradient-to-br from-[#ff5a36]/40 via-[#ff5a36]/0 to-[#ff5a36]/30 blur-2xl opacity-60 pointer-events-none" />

        <div className="relative rounded-[28px] border border-white/10 bg-[#0d0d0e]/90 backdrop-blur-xl shadow-[0_30px_80px_-20px_rgba(255,90,54,0.25)]">
          {/* Header strip */}
          <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-white/5">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-full bg-[#ff5a36]/15 flex items-center justify-center">
                <span className="text-base leading-none">🌮</span>
              </div>
              <span className="text-xs font-mono uppercase tracking-[0.18em] text-white/50">
                TACO Agent
              </span>
              <span className="text-xs text-white/30">·</span>
              <span className="text-xs font-mono text-white/50">
                {t("form_status")}
              </span>
            </div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-white/30 hidden sm:block">
              builds with Trae →
            </span>
          </div>

          <div className="relative px-6 pt-4 pb-5">
            <label className="block text-[11px] font-mono uppercase tracking-widest text-white/40 mb-2">
              {t("form_question")}
            </label>
            <div className="relative">
              <textarea
                ref={textareaRef}
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                    handleSubmit();
                  }
                }}
                placeholder=" "
                disabled={phase === "cooking"}
                rows={2}
                className="w-full resize-none bg-transparent text-white text-lg md:text-xl leading-relaxed placeholder-white/30 focus:outline-none disabled:opacity-50"
                style={{ minHeight: 72 }}
              />
              {/* Rotating placeholder */}
              {!idea && phase === "idle" && (
                <div className="pointer-events-none absolute inset-0 flex items-start text-lg md:text-xl text-white/30 leading-relaxed">
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={placeholderIdx}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.4 }}
                    >
                      {SAMPLE_PROMPTS[placeholderIdx]}
                    </motion.span>
                  </AnimatePresence>
                </div>
              )}
            </div>
          </div>

          {/* Footer bar with submit */}
          <div className="px-6 pb-5 flex items-center justify-between gap-3">
            <div className="hidden sm:flex items-center gap-1.5 text-[10px] font-mono text-white/30 uppercase tracking-widest">
              <kbd className="px-1.5 py-0.5 rounded border border-white/15 bg-white/5 text-white/60">
                ⌘
              </kbd>
              <kbd className="px-1.5 py-0.5 rounded border border-white/15 bg-white/5 text-white/60">
                ↵
              </kbd>
              <span className="ml-1">{t("form_kbd_hint")}</span>
            </div>
            <div className="sm:hidden" />
            <button
              type="submit"
              disabled={!idea.trim() || phase === "cooking"}
              className="group inline-flex items-center gap-2 rounded-full bg-[#ff5a36] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_24px_-6px_rgba(255,90,54,0.5)] transition-all hover:bg-[#ff7350] hover:scale-[1.02] disabled:opacity-40 disabled:cursor-not-allowed disabled:scale-100"
            >
              {phase === "cooking" ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t("form_cta_cooking")}
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {t("form_cta_cook")}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Sample chips */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <span className="text-[11px] font-mono uppercase tracking-widest text-white/30 mr-1">
          {t("form_chips_label")}
        </span>
        {SAMPLE_PROMPTS.slice(0, 5).map((p, i) => (
          <button
            key={i}
            type="button"
            onClick={() => useSample(i)}
            className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-white/70 hover:border-[#ff5a36]/50 hover:text-white transition-colors"
          >
            {p.split(" ").slice(0, 5).join(" ")}…
          </button>
        ))}
      </div>
    </form>
  );
}

/* ---------- result ---------- */

const BlueprintResult = ({
  blueprint,
  idea,
  revealedSections,
  onCopy,
  onReset,
  showCopied,
  ref,
}: {
  blueprint: Blueprint;
  idea: string;
  revealedSections: number;
  onCopy: () => void;
  onReset: () => void;
  showCopied: boolean;
  ref: React.RefObject<HTMLDivElement | null>;
}) => {
  const { t } = useLang();
  return (
    <div
      ref={ref}
      className="w-full max-w-4xl mx-auto"
    >
      {/* Result card */}
      <div className="relative rounded-[28px] border border-white/10 bg-[#0d0d0e]/90 backdrop-blur-xl shadow-[0_30px_80px_-20px_rgba(255,90,54,0.25)] overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-white/5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-full bg-[#ff5a36]/15 flex items-center justify-center text-lg flex-shrink-0">
              {blueprint.emoji}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-mono uppercase tracking-widest text-white/40">
                {t("result_label")}
              </div>
              <div className="text-white font-semibold truncate">
                {blueprint.productName}
              </div>
            </div>
          </div>
          <button
            onClick={onReset}
            className="text-xs font-mono uppercase tracking-widest text-white/40 hover:text-white transition-colors px-3 py-1.5 rounded-full border border-white/10 hover:border-white/30 flex-shrink-0"
          >
            {t("result_new_idea")}
          </button>
        </div>

        {/* Readiness gauge */}
        <div className="px-6 py-4 border-b border-white/5 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-white/40 mb-1">
              {t("result_readiness")}
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-3xl font-bold text-[#ff5a36] tabular-nums">
                {blueprint.readinessScore}
              </span>
              <span className="text-sm text-white/40">/ 100</span>
            </div>
          </div>
          <div className="md:col-span-2">
            <div className="text-[10px] font-mono uppercase tracking-widest text-white/40 mb-1">
              {t("result_what_taco_sees")}
            </div>
            <p className="text-sm text-white/70 leading-relaxed">
              {blueprint.readinessNote}
            </p>
          </div>
        </div>

        {/* User idea echo */}
        <div className="px-6 py-3 border-b border-white/5 bg-white/[0.02]">
          <div className="text-[10px] font-mono uppercase tracking-widest text-white/30 mb-1">
            {t("result_your_idea")}
          </div>
          <p className="text-sm text-white/60 italic">"{idea}"</p>
        </div>

        {/* Sections stream */}
        <div className="px-6 py-4 space-y-4">
          {blueprint.sections.map((section, i) => (
            <AnimatePresence key={section.key}>
              {i < revealedSections && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, ease: "easeOut" }}
                  className="border-l-2 border-[#ff5a36]/40 pl-4"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <CircleCheck className="h-3.5 w-3.5 text-[#ff5a36]" />
                    <h3 className="text-xs font-mono uppercase tracking-widest text-white/80">
                      {section.title}
                    </h3>
                  </div>
                  <pre className="text-sm text-white/70 leading-relaxed whitespace-pre-wrap font-sans">
                    {section.body}
                  </pre>
                </motion.div>
              )}
            </AnimatePresence>
          ))}
          {revealedSections < blueprint.sections.length && (
            <div className="flex items-center gap-2 text-xs font-mono text-white/30 pt-1">
              <Loader2 className="h-3 w-3 animate-spin" />
              {t("result_writing_next")}
            </div>
          )}
        </div>

        {/* ROI strip */}
        {revealedSections >= blueprint.sections.length && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="px-6 py-4 border-t border-white/5 grid grid-cols-1 md:grid-cols-3 gap-4 bg-gradient-to-br from-[#ff5a36]/10 via-transparent to-transparent"
          >
            <ROIStat label={t("result_time_saved")} value={blueprint.roi.timeSaved} />
            <ROIStat
              label={t("result_revisions")}
              value={blueprint.roi.revisionsAvoided}
            />
            <ROIStat
              label={t("result_handoff")}
              value={blueprint.roi.handoffSpeed}
            />
          </motion.div>
        )}

        {/* Copy CTA */}
        {revealedSections >= blueprint.sections.length && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className="px-6 py-5 border-t border-white/5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
          >
            <button
              onClick={onCopy}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#ff5a36] px-6 py-4 text-base font-semibold text-white shadow-[0_12px_30px_-8px_rgba(255,90,54,0.55)] transition-all hover:bg-[#ff7350] hover:scale-[1.01]"
            >
              {showCopied ? (
                <>
                  <Check className="h-5 w-5" />
                  {t("result_copied")}
                </>
              ) : (
                <>
                  <Copy className="h-5 w-5" />
                  {t("result_copy")}
                </>
              )}
            </button>
            <a
              href="/signup"
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.03] px-5 py-4 text-sm font-semibold text-white hover:bg-white/[0.07] transition-colors whitespace-nowrap"
            >
              {t("result_save_unlimited")}
            </a>
          </motion.div>
        )}
      </div>

      {/* Bottom hint */}
      {revealedSections >= blueprint.sections.length && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="text-center text-xs font-mono text-white/40 mt-4"
        >
          {t("result_footer")}
        </motion.p>
      )}
    </div>
  );
};

function ROIStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] font-mono uppercase tracking-widest text-white/40 mb-1">
        {label}
      </div>
      <div className="text-sm text-white font-medium leading-snug">
        {value}
      </div>
    </div>
  );
}

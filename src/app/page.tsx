"use client";

import Link from "next/link";
import { VibeForm } from "@/components/landing/vibe-form";
import {
  Sparkles,
  FileText,
  Workflow,
  Database,
  Send,
  Check,
  ArrowRight,
  Shield,
  Lock,
  Building2,
} from "lucide-react";
import {
  LangProvider,
  LangSwitch,
  HackathonPopup,
  useLang,
} from "@/lib/landing/lang-provider";
import {
  LAYERS_I18N,
  NEGATIVES_I18N,
  POSITIVES_I18N,
  FAQS_I18N,
} from "@/lib/landing/i18n";

export default function LandingPage() {
  return (
    <LangProvider>
      <LandingInner />
      <HackathonPopup />
    </LangProvider>
  );
}

function LandingInner() {
  const { lang, t } = useLang();
  return (
    <div className="relative min-h-screen bg-[#0a0a0b] text-white overflow-x-hidden">
      {/* Background gradient + grain */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[800px] bg-[radial-gradient(60%_50%_at_50%_0%,rgba(255,90,54,0.18),rgba(10,10,11,0)_70%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.025] mix-blend-overlay bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22200%22 height=%22200%22><filter id=%22n%22><feTurbulence baseFrequency=%220.85%22/></filter><rect width=%22200%22 height=%22200%22 filter=%22url(%23n)%22/></svg>')]" />

      <TopNav />

      {/* Trust strip — enterprise marker */}
      <div className="relative px-4 -mt-2 mb-6">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[10px] font-mono uppercase tracking-widest text-white/40">
          <span className="inline-flex items-center gap-1.5">
            <Shield className="h-3 w-3" /> SOC-2 in progress
          </span>
          <span>·</span>
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3 w-3" />{" "}
            {lang === "id" ? "Private TACO instance" : "Private TACO instance"}
          </span>
          <span>·</span>
          <span className="inline-flex items-center gap-1.5">
            <Building2 className="h-3 w-3" />{" "}
            {lang === "id" ? "Enterprise-ready" : "Enterprise-ready"}
          </span>
        </div>
      </div>

      {/* Hero */}
      <section className="relative pt-12 md:pt-20 pb-20 md:pb-32 px-4">
        <div className="max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 mb-6">
            <span className="text-base leading-none">🌮</span>
            <span className="text-xs font-mono uppercase tracking-widest text-white/70">
              {t("hero_pill")}
            </span>
          </div>

          <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold tracking-tight text-white">
            {t("hero_title_a")}{" "}
            <span className="text-[#ff5a36]">{t("hero_title_taco")}</span>.
            <br className="hidden md:block" />
            {t("hero_title_b")}{" "}
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-white to-white/60">
              {t("hero_title_trae")}
            </span>
            .
          </h1>

          <p className="mt-6 text-base md:text-lg text-white/60 max-w-3xl mx-auto leading-relaxed">
            {t("hero_subtitle")}
          </p>
        </div>

        {/* Vibe form — the showpiece */}
        <div className="mt-12 md:mt-16 px-2">
          <VibeForm />
        </div>
      </section>

      {/* "Made for Trae" strip */}
      <section className="relative px-4 py-10 border-y border-white/5 bg-white/[0.015]">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-center gap-3 md:gap-6 text-center md:text-left">
          <span className="text-xs font-mono uppercase tracking-widest text-white/40">
            {t("strip_built_to_feed")}
          </span>
          <span className="text-2xl font-bold text-white">Trae</span>
          <span className="text-xs font-mono uppercase tracking-widest text-white/40">
            {t("strip_not_replace")}
          </span>
          <span className="hidden md:inline text-white/20">·</span>
          <span className="text-xs text-white/40">{t("strip_caption")}</span>
        </div>
      </section>

      {/* 3-step explainer */}
      <section className="relative px-4 py-20 md:py-28">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12 md:mb-16">
            <p className="text-xs font-mono uppercase tracking-widest text-[#ff5a36] mb-3">
              {t("how_label")}
            </p>
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
              {t("how_title")}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
            <Step
              n={1}
              icon={<FileText className="h-5 w-5" />}
              title={t("step1_title")}
              body={t("step1_body")}
            />
            <Step
              n={2}
              icon={<Sparkles className="h-5 w-5" />}
              title={t("step2_title")}
              body={t("step2_body")}
            />
            <Step
              n={3}
              icon={<Send className="h-5 w-5" />}
              title={t("step3_title")}
              body={t("step3_body")}
            />
          </div>
        </div>
      </section>

      {/* What's in the blueprint */}
      <section className="relative px-4 py-20 md:py-28 border-t border-white/5">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs font-mono uppercase tracking-widest text-[#ff5a36] mb-3">
              {t("layers_label")}
            </p>
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
              {t("layers_title")}
            </h2>
            <p className="mt-4 text-white/60 max-w-2xl mx-auto">
              {t("layers_subtitle")}
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {LAYERS_I18N.map((l, i) => (
              <div
                key={l.key}
                className="rounded-2xl border border-white/10 bg-white/[0.02] p-4"
              >
                <div className="text-[#ff5a36] mb-2">{LAYER_ICONS[i]}</div>
                <div className="text-sm font-semibold text-white mb-1">
                  {l.title[lang]}
                </div>
                <div className="text-xs text-white/50 leading-relaxed">
                  {l.body[lang]}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Before / After */}
      <section className="relative px-4 py-20 md:py-28 border-t border-white/5 bg-gradient-to-b from-transparent via-[#ff5a36]/[0.04] to-transparent">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs font-mono uppercase tracking-widest text-[#ff5a36] mb-3">
              {t("why_label")}
            </p>
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
              {t("why_title_a")}
              <br />
              {t("why_title_b")}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
            <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-6 md:p-8">
              <div className="text-[10px] font-mono uppercase tracking-widest text-white/40 mb-3">
                {t("without_taco")}
              </div>
              <ul className="space-y-3 text-white/70">
                {NEGATIVES_I18N.map((tt, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <span className="text-red-400 mt-0.5">✕</span>
                    <span className="text-sm leading-relaxed">{tt[lang]}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-3xl border border-[#ff5a36]/30 bg-[#ff5a36]/[0.04] p-6 md:p-8">
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#ff5a36] mb-3">
                {t("with_taco")}
              </div>
              <ul className="space-y-3 text-white/80">
                {POSITIVES_I18N.map((tt, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <Check className="h-4 w-4 text-[#ff5a36] mt-0.5 flex-shrink-0" />
                    <span className="text-sm leading-relaxed">{tt[lang]}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="relative px-4 py-20 md:py-28 border-t border-white/5">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs font-mono uppercase tracking-widest text-[#ff5a36] mb-3">
              {t("faq_label")}
            </p>
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight">
              {t("faq_title")}
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS_I18N.map((f, i) => (
              <details
                key={i}
                className="group rounded-2xl border border-white/10 bg-white/[0.02] p-5"
              >
                <summary className="cursor-pointer list-none flex items-start justify-between gap-4">
                  <span className="text-base font-semibold text-white">
                    {f.q[lang]}
                  </span>
                  <span className="text-[#ff5a36] text-2xl leading-none group-open:rotate-45 transition-transform">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm text-white/70 leading-relaxed">
                  {f.a[lang]}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Footer CTA */}
      <section className="relative px-4 py-20 md:py-28 border-t border-white/5">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl md:text-5xl font-bold tracking-tight">
            {t("cta_title")}
          </h2>
          <p className="mt-4 text-white/60">{t("cta_body")}</p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <a
              href="#top"
              className="inline-flex items-center gap-2 rounded-full bg-[#ff5a36] px-6 py-3 text-sm font-semibold text-white hover:bg-[#ff7350] transition-colors"
            >
              <Sparkles className="h-4 w-4" />
              {t("cta_cook")}
            </a>
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.03] px-6 py-3 text-sm font-semibold text-white hover:bg-white/[0.07] transition-colors"
            >
              {t("cta_signup")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

function TopNav() {
  const { t } = useLang();
  return (
    <header id="top" className="relative z-10 px-4 py-5">
      <div className="max-w-5xl mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <span className="text-xl">🌮</span>
          <span className="font-bold tracking-tight">TanpaCoding</span>
        </Link>
        <nav className="flex items-center gap-2 sm:gap-3">
          <LangSwitch />
          <Link
            href="/login"
            className="hidden sm:inline-block text-sm text-white/70 hover:text-white px-3 py-1.5"
          >
            {t("nav_login")}
          </Link>
          <Link
            href="/signup"
            className="text-sm text-white font-medium bg-[#ff5a36] hover:bg-[#ff7350] rounded-full px-4 py-1.5 transition-colors"
          >
            {t("nav_signup")}
          </Link>
        </nav>
      </div>
    </header>
  );
}

function Footer() {
  const { t } = useLang();
  return (
    <footer className="relative border-t border-white/5 px-4 py-10">
      <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/40">
        <div className="flex items-center gap-2">
          <span>🌮</span>
          <span>{t("footer_tagline")}</span>
        </div>
        <div className="flex items-center gap-4 font-mono uppercase tracking-widest">
          <LangSwitch />
          <Link href="/login" className="hover:text-white">
            {t("nav_login").toLowerCase()}
          </Link>
          <Link href="/signup" className="hover:text-white">
            {t("nav_signup").toLowerCase()}
          </Link>
        </div>
      </div>
    </footer>
  );
}

function Step({
  n,
  icon,
  title,
  body,
}: {
  n: number;
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="relative rounded-3xl border border-white/10 bg-white/[0.02] p-6 md:p-7">
      <div className="absolute -top-3 left-6 px-2 py-0.5 rounded-full bg-[#ff5a36] text-[10px] font-mono uppercase tracking-widest text-white">
        step {n}
      </div>
      <div className="mt-2 mb-4 text-[#ff5a36]">{icon}</div>
      <h3 className="text-lg font-semibold text-white mb-2">{title}</h3>
      <p className="text-sm text-white/60 leading-relaxed">{body}</p>
    </div>
  );
}

const LAYER_ICONS = [
  <FileText key="0" className="h-4 w-4" />,
  <Sparkles key="1" className="h-4 w-4" />,
  <Database key="2" className="h-4 w-4" />,
  <Workflow key="3" className="h-4 w-4" />,
  <Send key="4" className="h-4 w-4" />,
  <Check key="5" className="h-4 w-4" />,
  <Sparkles key="6" className="h-4 w-4" />,
  <Send key="7" className="h-4 w-4" />,
];

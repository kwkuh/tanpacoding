"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Loader2,
  Mail,
  LockKeyhole,
  UserRound,
} from "lucide-react";

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupInner />
    </Suspense>
  );
}

function SignupInner() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/dash";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const r = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name || email.split("@")[0],
          email,
          password,
          // simplified: no agent PIN, no waitlist, no model selection
          autoProvision: true,
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error || "Signup gagal");
      router.push(next);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0a0a0b] text-white flex flex-col">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-[500px] bg-[radial-gradient(60%_50%_at_50%_0%,rgba(255,90,54,0.15),rgba(10,10,11,0)_70%)]" />

      <header className="relative px-4 py-5">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="text-xl">🌮</span>
            <span className="font-bold tracking-tight">TanpaCoding</span>
          </Link>
          <Link
            href="/login"
            className="text-sm text-white/70 hover:text-white"
          >
            Sudah punya akun? <span className="text-[#ff5a36]">Login</span>
          </Link>
        </div>
      </header>

      <main className="relative flex-1 flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 mb-4">
              <span>🌮</span>
              <span className="text-xs font-mono uppercase tracking-widest text-white/70">
                Akun gratis · unlimited blueprint
              </span>
            </div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
              Sign up TanpaCoding
            </h1>
            <p className="mt-2 text-sm text-white/50">
              Tanpa kartu kredit. Langsung pakai TACO 🌮 + simpan blueprint.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="rounded-3xl border border-white/10 bg-[#0d0d0e]/80 p-6 space-y-4 backdrop-blur-xl"
          >
            <Field
              icon={<UserRound className="h-4 w-4" />}
              label="Nama (optional)"
              type="text"
              value={name}
              onChange={setName}
              placeholder="Kukuh"
            />
            <Field
              icon={<Mail className="h-4 w-4" />}
              label="Email"
              type="email"
              value={email}
              onChange={setEmail}
              placeholder="kamu@email.com"
              required
              autoFocus
            />
            <Field
              icon={<LockKeyhole className="h-4 w-4" />}
              label="Password"
              type="password"
              value={password}
              onChange={setPassword}
              placeholder="minimal 8 karakter"
              required
            />

            {error && (
              <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !email || password.length < 8}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#ff5a36] px-4 py-3 text-sm font-semibold text-white hover:bg-[#ff7350] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Bikin akun…
                </>
              ) : (
                <>
                  Sign up & masuk dashboard
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>

            <p className="text-xs text-white/30 text-center pt-1">
              Dengan sign up, lo setuju TanpaCoding bikin TACO instance privat
              buat akun lo. No spam, no card.
            </p>
          </form>

          <p className="text-center text-xs text-white/30 mt-6">
            🌮 cooked by TACO · 🛠 built by Trae
          </p>
        </div>
      </main>
    </div>
  );
}

function Field({
  icon,
  label,
  type,
  value,
  onChange,
  placeholder,
  required,
  autoFocus,
}: {
  icon: React.ReactNode;
  label: string;
  type: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  autoFocus?: boolean;
}) {
  return (
    <div>
      <label className="block text-[11px] font-mono uppercase tracking-widest text-white/40 mb-1.5">
        {label}
      </label>
      <div className="relative">
        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30">
          {icon}
        </div>
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
          autoFocus={autoFocus}
          autoComplete={
            type === "password"
              ? "new-password"
              : type === "email"
                ? "email"
                : "name"
          }
          className="w-full rounded-xl border border-white/10 bg-white/[0.03] pl-10 pr-3 py-2.5 text-sm text-white placeholder-white/30 focus:outline-none focus:border-[#ff5a36]/50 transition-colors"
        />
      </div>
    </div>
  );
}

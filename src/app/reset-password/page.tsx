"use client";
import { useState, Suspense } from "react";
import { motion } from "motion/react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

function ResetForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const passwordsMatch = password === confirm;
  const passwordValid = password.length >= 8;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordsMatch || !passwordValid) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to reset password");
        return;
      }
      setSuccess(true);
    } catch (e: any) {
      setError(e.message || "Network error");
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="text-center">
        <div className="w-14 h-14 mx-auto mb-6 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center">
          <svg className="w-7 h-7 text-[#A1A1A1]" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
        </div>
        <h1 className="font-normal text-3xl tracking-tighter text-white mb-3 leading-none">Invalid link</h1>
        <p className="text-sm text-[#A1A1A1] font-mono mb-8">This reset link is invalid or missing a token.</p>
        <Link href="/forgot-password" className="text-[#ff5a2d] text-sm font-mono hover:underline">
          Request a new reset link →
        </Link>
      </div>
    );
  }

  if (success) {
    return (
      <div className="text-center">
        <div className="w-14 h-14 mx-auto mb-6 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center">
          <svg className="w-7 h-7 text-[#A1A1A1]" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
        </div>
        <h1 className="font-normal text-3xl tracking-tighter text-white mb-3 leading-none">Password reset!</h1>
        <p className="text-sm text-[#A1A1A1] font-mono mb-8">Your password has been updated successfully.</p>
        <Link
          href="/login"
          className="inline-flex items-center bg-white text-black font-medium py-2.5 px-5 rounded-lg transition-opacity hover:opacity-90 text-sm uppercase tracking-wide font-mono"
        >
          SIGN IN →
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1 className="font-normal text-3xl tracking-tighter sm:text-4xl text-white mb-2 leading-none">
        New password
      </h1>
      <p className="text-sm text-[#A1A1A1] font-mono mb-10">
        Enter your new password below
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div>
          <label className="text-[#A1A1A1] text-xs font-mono uppercase tracking-wider mb-2 block">New Password</label>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Min 8 characters"
            autoFocus
            required
            minLength={8}
            className="w-full bg-[#000] border border-white/10 rounded-lg px-4 py-3 text-white font-mono text-sm focus:outline-none focus:border-[#ff5a2d]/50 transition-colors placeholder:text-white/20"
          />
          {password && !passwordValid && (
            <p className="text-[#ff5a2d] text-xs font-mono mt-1.5">Minimum 8 characters</p>
          )}
        </div>

        <div>
          <label className="text-[#A1A1A1] text-xs font-mono uppercase tracking-wider mb-2 block">Confirm Password</label>
          <input
            type="password"
            value={confirm}
            onChange={e => setConfirm(e.target.value)}
            placeholder="Repeat password"
            required
            className={`w-full bg-[#000] border rounded-lg px-4 py-3 text-white font-mono text-sm focus:outline-none transition-colors placeholder:text-white/20 ${
              confirm && !passwordsMatch ? "border-red-500/50 focus:border-red-500" : "border-white/10 focus:border-[#ff5a2d]/50"
            }`}
          />
          {confirm && !passwordsMatch && (
            <p className="text-red-400 text-xs font-mono mt-1.5">Passwords do not match</p>
          )}
        </div>

        {error && (
          <div className="text-red-400 text-sm font-mono bg-red-400/5 border border-red-400/20 rounded-lg px-4 py-3">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading || !passwordValid || !passwordsMatch}
          className="w-full inline-flex items-center justify-center bg-white text-black font-medium py-2.5 px-5 rounded-lg transition-opacity hover:opacity-90 text-sm uppercase tracking-wide font-mono disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {loading ? "Resetting..." : "SET NEW PASSWORD →"}
        </button>

        <p className="text-center">
          <Link href="/login" className="text-[#A1A1A1] text-xs font-mono hover:text-white transition-colors">
            ← Back to sign in
          </Link>
        </p>
      </form>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="dash-deck public-deck min-h-screen bg-[#000] text-white">
      {/* Nav */}
      <nav className="sticky top-0 z-50 bg-[#000] border-b border-white/5">
        <div className="mx-auto flex w-full max-w-5xl px-4 py-4 sm:px-6 sm:py-5">
          <div className="flex items-center justify-between gap-3 w-full">
            <a href="https://tanpacoding.com" className="flex shrink-0 items-center gap-2 text-lg font-bold text-white">
              <div className="h-8 w-8 rounded-lg bg-[#ff5a2d] flex items-center justify-center text-white font-bold text-base">A</div>
              TanpaCoding
            </a>
            <a href="/login" className="text-sm font-mono text-[#A1A1A1] hover:text-white transition-colors">
              SIGN IN
            </a>
          </div>
        </div>
      </nav>

      {/* Content */}
      <main className="max-w-5xl mx-auto px-6 py-16 sm:py-24">
        <div className="max-w-sm mx-auto">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <Suspense fallback={<div className="text-[#A1A1A1] text-center py-8 font-mono text-sm">Loading...</div>}>
              <ResetForm />
            </Suspense>
          </motion.div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 mt-20">
        <div className="max-w-5xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 font-bold text-white">
            <div className="h-6 w-6 rounded bg-[#ff5a2d] flex items-center justify-center text-white text-xs font-bold">A</div>
            TanpaCoding
          </div>
          <p className="text-xs font-mono text-[#A1A1A1]">© 2026 TanpaCoding. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}

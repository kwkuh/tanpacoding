"use client";
import { useState } from "react";
import { motion } from "motion/react";
import Link from "next/link";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to send reset email");
        return;
      }
      setSent(true);
    } catch (e: any) {
      setError(e.message || "Network error");
    } finally {
      setLoading(false);
    }
  };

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
            {sent ? (
              <div className="text-center">
                <div className="w-14 h-14 mx-auto mb-6 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center">
                  <svg className="w-7 h-7 text-[#A1A1A1]" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                </div>
                <h1 className="font-normal text-3xl tracking-tighter text-white mb-3 leading-none">Check your email</h1>
                <p className="text-sm text-[#A1A1A1] font-mono mb-2">
                  If an account with <span className="text-white">{email}</span> exists, we sent a password reset link.
                </p>
                <p className="text-xs text-[#A1A1A1]/50 font-mono mb-8">The link expires in 1 hour.</p>
                <Link href="/login" className="text-[#ff5a2d] text-sm font-mono hover:underline">
                  ← Back to sign in
                </Link>
              </div>
            ) : (
              <>
                <h1 className="font-normal text-3xl tracking-tighter sm:text-4xl text-white mb-2 leading-none">
                  Reset password
                </h1>
                <p className="text-sm text-[#A1A1A1] font-mono mb-10">
                  Enter your email and we&#39;ll send you a reset link
                </p>

                <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                  <div>
                    <label className="text-[#A1A1A1] text-xs font-mono uppercase tracking-wider mb-2 block">Email Address</label>
                    <input
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoFocus
                      required
                      className="w-full bg-[#000] border border-white/10 rounded-lg px-4 py-3 text-white font-mono text-sm focus:outline-none focus:border-[#ff5a2d]/50 transition-colors placeholder:text-white/20"
                    />
                  </div>

                  {error && (
                    <div className="text-red-400 text-sm font-mono bg-red-400/5 border border-red-400/20 rounded-lg px-4 py-3">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading || !email.trim()}
                    className="w-full inline-flex items-center justify-center bg-white text-black font-medium py-2.5 px-5 rounded-lg transition-opacity hover:opacity-90 text-sm uppercase tracking-wide font-mono disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {loading ? "Sending..." : "SEND RESET LINK →"}
                  </button>

                  <p className="text-center">
                    <Link href="/login" className="text-[#A1A1A1] text-xs font-mono hover:text-white transition-colors">
                      ← Back to sign in
                    </Link>
                  </p>
                </form>
              </>
            )}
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

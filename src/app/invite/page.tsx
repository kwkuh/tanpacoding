"use client";

import { useState, useEffect } from "react";

export default function InvitePage() {
  const [referralCode, setReferralCode] = useState("");
  const [referralCount, setReferralCount] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // Get referral code from ab_user
    const abUser = JSON.parse(localStorage.getItem("ab_user") || "{}");
    if (abUser.referralCode) {
      setReferralCode(abUser.referralCode);
      setReferralCount(abUser.referralCount || 0);
    }
  }, []);

  const referralLink = typeof window !== "undefined" && referralCode
    ? `${window.location.origin}/waitlist?ref=${referralCode}`
    : "";

  function copyLink() {
    navigator.clipboard.writeText(referralLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const needed = Math.max(0, 3 - referralCount);
  const progress = Math.min(3, referralCount);

  return (
    <div className="dash-deck public-deck min-h-screen bg-[#000] text-white flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold mb-2">Invite Friends</h1>
          <p className="text-white/50 text-sm">Invite 3 friends to unlock extra credits</p>
        </div>

        {/* Progress */}
        <div className="bg-white/5 border border-white/10 rounded-xl p-6 mb-6">
          <div className="flex justify-between items-center mb-3">
            <span className="text-sm text-white/60">Friends invited</span>
            <span className="text-sm font-bold text-[#ff5a2d]">{progress}/3</span>
          </div>
          <div className="w-full bg-white/10 rounded-full h-2 mb-4">
            <div
              className="bg-[#ff5a2d] h-2 rounded-full transition-all"
              style={{ width: `${(progress / 3) * 100}%` }}
            />
          </div>
          {progress >= 3 ? (
            <p className="text-green-400 text-sm text-center">🎉 Unlocked! Extra credits added to your account</p>
          ) : (
            <p className="text-white/40 text-xs text-center">Invite {needed} more friend{needed !== 1 ? "s" : ""} to unlock extra credits</p>
          )}
        </div>

        {/* Referral link */}
        <div className="bg-white/5 border border-white/10 rounded-xl p-6">
          <p className="text-sm text-white/60 mb-3">Your invite link</p>
          <div className="flex gap-2">
            <input
              readOnly
              value={referralLink || "Loading..."}
              className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-white/70 outline-none"
            />
            <button
              onClick={copyLink}
              disabled={!referralLink}
              className="px-4 py-2 bg-[#ff5a2d] hover:bg-[#ff4010] disabled:opacity-40 text-white text-sm rounded-lg font-medium transition-colors"
            >
              {copied ? "Copied!" : "Copy"}
            </button>
          </div>
          <p className="text-xs text-white/30 mt-3">Share this link — each friend who signs up counts toward your 3</p>
        </div>

        {/* Share buttons */}
        <div className="flex gap-3 mt-4">
          <a
            href={`https://twitter.com/intent/tweet?text=I'm using TanpaCoding — deploy AI agents in seconds! Join here: ${encodeURIComponent(referralLink)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-sm text-white/60 text-center transition-colors"
          >
            Share on X
          </a>
          <a
            href={`https://wa.me/?text=Check out TanpaCoding — AI agents running 24/7! ${encodeURIComponent(referralLink)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-sm text-white/60 text-center transition-colors"
          >
            WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState, useEffect } from "react";

export function CookieConsent() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem("cookie_consent");
    const path = window.location.pathname;
    const skip = path.startsWith("/admin") || path.startsWith("/dash") || path === "/";
    if (!consent && !skip) setShow(true);
  }, []);

  const accept = () => {
    localStorage.setItem("cookie_consent", "accepted");
    setShow(false);
  };

  const decline = () => {
    localStorage.setItem("cookie_consent", "declined");
    setShow(false);
    // Disable GA if declined
    if (typeof window !== "undefined") {
      ((window as unknown) as Record<string, unknown>)[`ga-disable-${process.env.NEXT_PUBLIC_GA_ID}`] = true;
    }
  };

  if (!show) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 p-4">
      <div className="max-w-lg mx-auto bg-[#f4f5f7] border border-[#191a1d]/10 rounded-2xl p-5 shadow-lg flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <p className="text-[#6a6f78] text-sm flex-1">
          We use cookies to improve your experience and analyze usage.
        </p>
        <div className="flex gap-2 shrink-0">
          <button onClick={decline} className="px-4 py-2 text-xs font-bold text-[#6a6f78] hover:text-[#191a1d] border border-[#191a1d]/10 rounded-lg transition-colors">
            Decline
          </button>
          <button onClick={accept} className="px-4 py-2 text-xs font-bold text-white bg-[#191a1d] rounded-lg hover:bg-[#34363b] transition-colors">
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}

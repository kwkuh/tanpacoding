"use client";
import { useEffect, useRef } from "react";

interface Ad {
  adText: string;
  title: string;
  cta: string;
  brandName: string;
  url: string;
  favicon: string;
  impUrl: string;
  clickUrl: string;
  placement?: string;
  placement_id?: string;
}

function fireEvent(event: string, ad: Ad) {
  const abUser = typeof window !== "undefined" ? JSON.parse(localStorage.getItem("ab_user") || "{}") : {};
  const email = abUser.email || "";
  if (!email) return;
  fetch("/api/gravity/event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      event,
      email,
      meta: { brandName: ad.brandName, title: ad.title, placement: ad.placement || "below_response" },
    }),
  }).catch(() => {});
}

export function GravityAd({ ad }: { ad: Ad | null }) {
  const tracked = useRef(false);

  useEffect(() => {
    if (!ad?.impUrl || tracked.current) return;
    tracked.current = true;
    const img = new Image();
    img.src = ad.impUrl;
    fireEvent("ad_impression", ad);
  }, [ad]);

  if (!ad) return null;

  return (
    <a
      href={ad.clickUrl || ad.url}
      target="_blank"
      rel="noopener noreferrer sponsored"
      className="group flex items-start gap-3 mt-3 p-3 rounded-lg border border-border/50 hover:border-border bg-muted/30 hover:bg-muted/50 transition-all"
      onClick={() => {
        if (ad.clickUrl) { const img = new Image(); img.src = ad.clickUrl; }
        fireEvent("ad_clicked", ad);
      }}
    >
      {ad.favicon && (
        <img src={ad.favicon} alt={ad.brandName} className="w-5 h-5 rounded mt-0.5 shrink-0" onError={e => (e.currentTarget.style.display = "none")} />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="text-[10px] text-muted-foreground/50 font-mono uppercase tracking-widest">Sponsored</span>
          {ad.brandName && <span className="text-[10px] text-muted-foreground/70 font-medium">{ad.brandName}</span>}
        </div>
        {ad.title && <p className="text-sm text-foreground/70 font-medium leading-snug group-hover:text-foreground/90 transition-colors">{ad.title}</p>}
        {ad.adText && <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{ad.adText}</p>}
        {ad.cta && <span className="inline-block mt-1.5 text-xs text-[#ff5a36] font-medium">{ad.cta} →</span>}
      </div>
    </a>
  );
}

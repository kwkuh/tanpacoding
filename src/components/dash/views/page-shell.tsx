"use client";

import { SidebarTrigger } from "@/components/ui/sidebar";

export function PageShell({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="dash-deck-canvas flex h-full flex-col">
      <header className="dash-deck-chrome sticky top-0 z-10 flex h-14 shrink-0 items-center gap-3 border-b px-4">
        <SidebarTrigger className="-ml-1 rounded-sm" />
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-sm font-semibold tracking-tight">
            {title}
          </div>
          {subtitle && (
            <div className="truncate text-[12px] text-muted-foreground">
              {subtitle}
            </div>
          )}
        </div>
        {action}
      </header>
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-6 py-8">{children}</div>
      </div>
    </div>
  );
}

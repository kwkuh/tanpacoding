"use client";

import { SessionProvider } from "next-auth/react";
import { AppConfigContext, useAppConfigLoader } from "@/hooks/use-app-config";

export function AuthWrapper({ children }: { children: React.ReactNode }) {
  const config = useAppConfigLoader();

  // Always wrap with SessionProvider — needed for Google OAuth
  // even when AUTH_ENABLED is false (custom auth still uses PIN/email)
  return (
    <SessionProvider>
      <AppConfigContext value={config}>
        {children}
      </AppConfigContext>
    </SessionProvider>
  );
}

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "TanpaCoding Workspace",
  description: "Plan, store, and ship Trae-ready blueprints with TACO.",
};

export default function DashLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}

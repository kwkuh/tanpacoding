import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AuthWrapper } from "@/components/auth-wrapper";
import { GoogleAnalytics } from "@/components/google-analytics";
import { CookieConsent } from "@/components/cookie-consent";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TanpaCoding — Enterprise planning layer for Trae",
  description:
    "TanpaCoding's TACO Agent transforms vague product ideas into production-grade blueprints — specification, UI, schema, workflow, integrations, ROI estimate, and a ready-to-paste Trae build prompt. Built for teams that ship with Trae.",
  keywords: [
    "TanpaCoding",
    "TACO Agent",
    "Trae",
    "AI product planning",
    "blueprint",
    "SaaS planning",
    "TACO Agent",
    "Trae hackathon",
  ],
  icons: { icon: "/favicon.ico" },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "TanpaCoding",
  },
  openGraph: {
    title: "TanpaCoding — Enterprise planning layer for Trae",
    description:
      "Idea in. Trae-ready blueprint out. TACO 🌮 plans the product; Trae builds it.",
    url: "https://tanpacoding.com",
    siteName: "TanpaCoding",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "TanpaCoding — Enterprise planning layer for Trae",
    description:
      "Idea in. Trae-ready blueprint out. TACO 🌮 plans the product; Trae builds it.",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased`}>
        <script dangerouslySetInnerHTML={{__html:`(function(){try{var t=localStorage.getItem("tanpacoding-theme")||"dark";if(t==="system"){var d=window.matchMedia("(prefers-color-scheme:dark)").matches;document.documentElement.classList.toggle("dark",d)}else{document.documentElement.classList.toggle("dark",t==="dark")}}catch(e){document.documentElement.classList.add("dark")}})();`}} />
        <GoogleAnalytics />
        <AuthWrapper>{children}</AuthWrapper>
        <CookieConsent />
      </body>
    </html>
  );
}

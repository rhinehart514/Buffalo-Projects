import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ViewTransitions } from "next-view-transitions";
import type { ReactNode } from "react";

// Display face is plumbed (Tailwind `font-display` utility) but not yet used by
// any rendered surface. Keep it available without paying for it on the critical
// path: `preload: false` drops the render-blocking preload link so the LCP text
// paints on Geist (already loaded with size-adjust metrics) with zero font CLS;
// `adjustFontFallback` derives fallback metrics so the swap-in is shift-free if
// a surface ever adopts it.
const clashDisplay = localFont({
  src: "./fonts/ClashDisplay-Variable.woff2",
  variable: "--font-display",
  display: "swap",
  preload: false,
  adjustFontFallback: "Arial",
});

import { Providers } from "./providers";

// Generated primitive color ramps (HSL channels). Source of truth:
// src/tokens/source/color.tokens.json → `pnpm tokens:build`. Loaded before
// globals.css so semantic vars can reference --neutral-*/--blue-* etc.
import "@/styles/tokens.generated.css";
import "@/styles/globals.css";
import ErrorBoundary from "@/components/ErrorBoundary";
import { BUFFALO_BRAND } from "@/tokens";

export const metadata: Metadata = {
  metadataBase: new URL("https://buffaloprojects.com"),
  title: {
    default: "Buffalo Projects — Claim what you shipped.",
    template: "%s | Buffalo Projects",
  },
  description:
    "Claim what you shipped — the work record for builders in Buffalo and Western New York. Real commits, real links, on-the-record vouches. Works for software, hardware, design, civic, and operations builders.",
  keywords: [
    "Buffalo builders",
    "Buffalo NY",
    "work record portfolio",
    "Western New York",
    "agent-readable profile",
    "MCP profile",
    "Buffalo projects",
  ],
  authors: [{ name: "Buffalo Projects" }],
  creator: "Buffalo Projects",
  publisher: "Buffalo Projects",
  // PWA configuration — manifest authored at app/manifest.ts (Metadata API)
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Buffalo Projects",
  },
  formatDetection: {
    telephone: false,
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://buffaloprojects.com",
    siteName: "Buffalo Projects",
    title: "Buffalo Projects — Claim what you shipped.",
    description:
      "Claim what you shipped — the work record for builders in Buffalo and Western New York. Auto-populated from your terminal, GitHub, and AI tools.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Buffalo Projects — Claim what you shipped.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Buffalo Projects — Claim what you shipped.",
    description:
      "Claim what you shipped — the work record for builders in Buffalo and Western New York. Auto-populated from your terminal, GitHub, and AI tools.",
    images: ["/og-image.png"],
    creator: "@buffaloprojects",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Dark canvas (near-black) per DESIGN.md dark-by-default doctrine.
  themeColor: BUFFALO_BRAND.surface.primary,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`dark bg-background ${clashDisplay.variable}`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      {/*
        No manual <head>: the apple-mobile-web-app meta tags come from the
        `appleWebApp` metadata config above, the apple-touch-icon from
        app/apple-icon.png, and the favicon set from app/icon.png +
        public/favicon.*. Hand-authoring them duplicated (and downgraded) the
        auto-generated tags.
      */}
      <body
        className={`${GeistSans.variable} ${GeistMono.variable} font-sans antialiased`}
      >
        <ErrorBoundary>
          {/* ONE app-wide view-transition provider (the journey spine). It
              enables shared-element morphs across EVERY route group — landing →
              /join → /b/[handle] → /app — so the record/project element persists
              and morphs instead of hard-cutting. A single root provider is
              required: nested providers from this library shadow each other via
              context and would break cross-group morphs. Individual surfaces opt
              in by importing Link/useTransitionRouter from next-view-transitions;
              plain next/link stays a normal navigation. House timing +
              reduced-motion guard live in globals.css. */}
          <ViewTransitions>
            <Providers>{children}</Providers>
          </ViewTransitions>
        </ErrorBoundary>
      </body>
    </html>
  );
}

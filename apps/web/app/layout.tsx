import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";

const clashDisplay = localFont({
  src: "./fonts/ClashDisplay-Variable.woff2",
  variable: "--font-display",
  display: "swap",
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
  // PWA configuration
  manifest: "/manifest.json",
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
  themeColor: BUFFALO_BRAND.surface.secondary,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`bg-background ${clashDisplay.variable}`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="black-translucent"
        />
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
      </head>
      <body
        className={`${GeistSans.variable} ${GeistMono.variable} font-sans antialiased`}
      >
        <ErrorBoundary>
          <Providers>{children}</Providers>
        </ErrorBoundary>
      </body>
    </html>
  );
}

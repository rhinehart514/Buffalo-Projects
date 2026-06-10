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

import "@/styles/globals.css";
import ErrorBoundary from "@/components/ErrorBoundary";
import { BUFFALO_BRAND } from "@/tokens";

export const metadata: Metadata = {
  metadataBase: new URL("https://buffaloprojects.com"),
  title: {
    default:
      "Buffalo Projects — Claim what you shipped. For college builders in Buffalo",
    template: "%s | Buffalo Projects",
  },
  description:
    "Claim what you shipped — the work record for college builders in Buffalo. Real commits, real links, on-the-record vouches. Auto-populated from your terminal, GitHub, and AI tools.",
  keywords: [
    "Buffalo college builders",
    "Buffalo NY",
    "student work portfolio",
    "UB Buff State Canisius",
    "agent-readable profile",
    "MCP profile",
    "WNY students who ship",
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
    title:
      "Buffalo Projects — Claim what you shipped. For college builders in Buffalo",
    description:
      "Claim what you shipped — the work record for college builders in Buffalo. Auto-populated from your terminal, GitHub, and AI tools.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Buffalo Projects — Claim what you shipped. For college builders in Buffalo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title:
      "Buffalo Projects — Claim what you shipped. For college builders in Buffalo",
    description:
      "Claim what you shipped — the work record for college builders in Buffalo. Auto-populated from your terminal, GitHub, and AI tools.",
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

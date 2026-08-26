import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { ViewTransitions } from "next-view-transitions";
import type { ReactNode } from "react";

// Generated primitive color ramps (HSL channels). Source of truth:
// src/tokens/source/color.tokens.json → `pnpm tokens:build`. Loaded before
// globals.css so semantic vars can reference --neutral-*/--blue-* etc.
import "@/styles/tokens.generated.css";
import "@/styles/globals.css";
import "@/styles/buffalo-foundation.css";
import { ServiceWorkerRegistration } from "@/components/pwa";
import { IN_PERSON_COHORT } from "@/incubator/openCohort";
import { BUFFALO_BRAND } from "@/tokens";

export const metadata: Metadata = {
  metadataBase: new URL("https://buffaloprojects.com"),
  title: {
    default: "Buffalo Projects",
    template: "%s | Buffalo Projects",
  },
  description:
    "Tell us what you are trying to make happen in Buffalo. Find what matters, work on it, and keep going. Buffalo Projects is free.",
  keywords: [
    "Buffalo AI community",
    "Buffalo AI meetup",
    "Buffalo AI cohort",
    "learn AI in Buffalo",
    "build with AI in Buffalo",
    IN_PERSON_COHORT.place,
    "Western New York",
    "Buffalo Projects Open Cohort",
  ],
  authors: [{ name: "Buffalo Projects" }],
  creator: "Buffalo Projects",
  publisher: "Buffalo Projects",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-32.png", type: "image/png", sizes: "32x32" },
    ],
    apple: [
      { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
  },
  formatDetection: {
    telephone: false,
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://buffaloprojects.com",
    siteName: "Buffalo Projects",
    title: "Buffalo Projects",
    description:
      "Tell us what you are trying to make happen in Buffalo. Find what matters, work on it, and keep going. Buffalo Projects is free.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Buffalo Projects",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Buffalo Projects",
    description:
      "Tell us what you are trying to make happen in Buffalo. Find what matters, work on it, and keep going. Buffalo Projects is free.",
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
  verification: process.env["GOOGLE_SITE_VERIFICATION"]
    ? { google: process.env["GOOGLE_SITE_VERIFICATION"] }
    : undefined,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Dark canvas (near-black) for the inherited workspace register.
  themeColor: BUFFALO_BRAND.surface.primary,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className="dark bg-background"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      {/* No manual head: Next owns metadata tags, icons, and favicons. */}
      <body
        className={`${GeistSans.variable} ${GeistMono.variable} font-[family-name:var(--font-geist-sans)] antialiased`}
      >
        <ViewTransitions>
          {/* This runs from server-rendered HTML before Next hydrates. Returning
              visitors may still have the retired CacheFirst worker, which can
              serve stale chunk IDs and strand navigation on app/loading.tsx. */}
          <Script
            id="retire-legacy-service-worker"
            strategy="beforeInteractive"
          >
            {`(() => {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker
    .getRegistrations()
    .then((registrations) =>
      Promise.all(registrations.map((registration) => registration.unregister())),
    )
    .then(() => {
      if (!("caches" in window)) return;
      return caches
        .keys()
        .then((keys) => Promise.all(keys.map((key) => caches.delete(key))));
    })
    .catch(() => undefined);
})();`}
          </Script>
          <ServiceWorkerRegistration />
          {children}
        </ViewTransitions>
      </body>
    </html>
  );
}

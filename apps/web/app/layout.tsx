import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { ViewTransition } from "react";
import type { ReactNode } from "react";

import "@/styles/globals.css";
import "@/styles/component-foundation.css";
import { DoorSaid } from "@/emailDoor/DoorSaid";
import { calSans } from "@/fonts/calSans";
import { geist } from "@/fonts/geist";
import { publicPageMetadata, PUBLIC_SITE_URL } from "@/lib/publicPages";
import { SITE_SUMMARY } from "@/lib/siteIdentity";
import { cn } from "@/lib/utils";
import { ANALYTICS_CONSENT_STORED_SCRIPT } from "@/services/analyticsConsent";
import { FOUNDATIONS } from "@/tokens/foundations";

const SITE_DESCRIPTION = SITE_SUMMARY;

export const metadata: Metadata = publicPageMetadata({
  metadataBase: new URL(PUBLIC_SITE_URL),
  title: {
    default: "Buffalo Projects",
    template: "%s | Buffalo Projects",
  },
  description: SITE_DESCRIPTION,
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
  share: {
    title: "Buffalo Projects",
    description: SITE_DESCRIPTION,
    image: {
      url: "/og-image.png",
      width: 1200,
      height: 630,
      alt: "Buffalo Projects",
    },
    locale: "en_US",
  },
  openGraph: { url: PUBLIC_SITE_URL },
  twitter: { creator: "@buffaloprojects" },
  verification: {
    google: process.env["GOOGLE_SITE_VERIFICATION"],
    // Public ownership proof returned by Bing GetUserSites for this domain.
    other: { "msvalidate.01": "1BE24C85EC425B5A52FA9AD3B494BF9B" },
  },
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: FOUNDATIONS.canvas,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={cn(geist.variable, calSans.variable)}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      {/* No manual head: Next owns metadata tags, icons, and favicons. */}
      <body className="antialiased">
        <script
          dangerouslySetInnerHTML={{ __html: ANALYTICS_CONSENT_STORED_SCRIPT }}
        />
        {/* This runs from server-rendered HTML before Next hydrates. Returning
              visitors may still have the retired CacheFirst worker, which can
              serve stale chunk IDs and strand navigation on app/loading.tsx. */}
        <Script id="retire-legacy-service-worker" strategy="beforeInteractive">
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
        <ViewTransition default="bp-route">{children}</ViewTransition>
        <DoorSaid />
      </body>
    </html>
  );
}

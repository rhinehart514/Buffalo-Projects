import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata } from "next";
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
    default: "Buffalo Projects - Turn real work into proof you can send",
    template: "%s | Buffalo Projects",
  },
  description:
    "Buffalo Projects is an open-source proof accelerator that helps students turn scattered projects, evidence, milestones, and outcomes into proof pages they can inspect, share, and improve.",
  keywords: [
    "student builders",
    "Buffalo NY",
    "college opportunities",
    "student project profile",
    "WNY internships",
    "proof infrastructure",
    "proof accelerator",
    "peer vouches",
  ],
  authors: [{ name: "Buffalo Projects" }],
  creator: "Buffalo Projects",
  publisher: "Buffalo Projects",
  // PWA configuration
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Buffalo",
  },
  formatDetection: {
    telephone: false,
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://buffaloprojects.com",
    siteName: "Buffalo Projects",
    title: "Buffalo Projects - Turn real work into proof you can send",
    description:
      "Capture work, structure proof, publish a profile, send it toward a goal, and improve from signals.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Buffalo Projects - Turn real work into proof you can send",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Buffalo Projects - Turn real work into proof you can send",
    description:
      "Capture a project, prove it with evidence, and send the strongest link.",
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

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`dark bg-background ${clashDisplay.variable}`}
      suppressHydrationWarning
    >
      <head>
        <meta name="theme-color" content={BUFFALO_BRAND.surface.secondary} />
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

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

export const metadata: Metadata = {
  metadataBase: new URL("https://buffaloprojects.com"),
  title: {
    default:
      "Buffalo Projects — The open-source accelerator for student entrepreneurs",
    template: "%s | Buffalo Projects",
  },
  description:
    "An open-source accelerator for student entrepreneurs and differentiators. Your projects, your vouches, your opportunities — one page that stays current. Open to any student.",
  keywords: [
    "student accelerator",
    "Buffalo NY",
    "college opportunities",
    "student portfolio",
    "WNY internships",
    "project showcase",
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
    title: "Buffalo Projects — Where students who build get found",
    description:
      "Your projects, your vouches, your opportunities — one page that stays current. WNY's open accelerator for students who make things.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Buffalo Projects — The open-source accelerator for student entrepreneurs",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title:
      "Buffalo Projects — The open-source accelerator for student entrepreneurs",
    description:
      "An open-source accelerator for student entrepreneurs and differentiators. Your projects, your vouches, your opportunities — one page that stays current. Open to any student.",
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
    <html lang="en" className={`dark bg-background ${clashDisplay.variable}`}>
      <head>
        <meta name="theme-color" content="#1a1a1a" />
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

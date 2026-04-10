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
    default: "Buffalo Projects — Your work is the resume",
    template: "%s | Buffalo Projects",
  },
  description:
    "Show what you've built, not what you claim. Buffalo Projects turns your GitHub commits, shipped projects, and peer vouches into a living credential.",
  keywords: [
    "builder portfolio",
    "developer portfolio",
    "GitHub portfolio",
    "Buffalo NY",
    "tech jobs Buffalo",
    "self-taught developer",
    "project showcase",
  ],
  authors: [{ name: "Buffalo Projects" }],
  creator: "Buffalo Projects",
  publisher: "Buffalo Projects",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://buffaloprojects.com",
    siteName: "Buffalo Projects",
    title: "Buffalo Projects — Your work is the resume",
    description:
      "Show what you've built, not what you claim. GitHub commits, shipped projects, and peer vouches become your living credential.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Buffalo Projects — Your work is the resume",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Buffalo Projects — Your work is the resume",
    description:
      "Show what you've built, not what you claim. GitHub commits, shipped projects, and peer vouches become your living credential.",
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

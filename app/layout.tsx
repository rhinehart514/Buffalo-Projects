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
import { UpdatesWidget } from "@/components/updates/UpdatesWidget";

export const metadata: Metadata = {
  metadataBase: new URL("https://buffaloprojects.com"),
  title: {
    default: "Buffalo Projects — 5-Week Builder Accelerator in Buffalo, NY",
    template: "%s | Buffalo Projects",
  },
  description:
    "A free 5-week accelerator for founders and operators. Ship a product or solve a real problem — then present what you built at Demo Day.",
  keywords: [
    "builder accelerator",
    "startup cohort",
    "operator program",
    "Buffalo NY",
    "demo day",
    "build in public",
    "free accelerator",
  ],
  authors: [{ name: "Buffalo Projects" }],
  creator: "Buffalo Projects",
  publisher: "Buffalo Projects",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://buffaloprojects.com",
    siteName: "Buffalo Projects",
    title: "Buffalo Projects — 5-Week Builder Accelerator in Buffalo, NY",
    description:
      "A free 5-week accelerator for founders and operators. Ship a product or solve a real problem — then present what you built at Demo Day.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Buffalo Projects — Builder Accelerator",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Buffalo Projects — 5-Week Builder Accelerator in Buffalo, NY",
    description:
      "A free 5-week accelerator for founders and operators. Ship a product or solve a real problem — then present what you built at Demo Day.",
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
          <Providers>
            {children}
            <UpdatesWidget />
          </Providers>
        </ErrorBoundary>
      </body>
    </html>
  );
}

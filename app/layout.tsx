import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { Providers } from "./providers";

import "@/styles/globals.css";
import { LandingNav } from "@/components/navigation/LandingNav";

export const metadata: Metadata = {
  title: "Buffalo Projects",
  description:
    "Publish credible project pages, triage mentors, and drive Buffalo cohorts forward.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="bg-background">
      <body
        className={`${GeistSans.variable} ${GeistMono.variable} font-sans antialiased`}
      >
        <Providers>
          <LandingNav />
          <main id="main-content" className="min-h-screen">
            {children}
          </main>
        </Providers>
      </body>
    </html>
  );
}

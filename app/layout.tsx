import type { Metadata } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";

import { Providers } from "./providers";

import "@/styles/globals.css";
import { AppFooter } from "@/components/common/AppFooter";
import { PlatformNavNext } from "@/components/navigation/PlatformNavNext";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Buffalo Projects",
  description:
    "Publish credible project pages, triage mentors, and drive Buffalo cohorts forward.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="bg-background">
      <body className={inter.className}>
        <Providers>
          <PlatformNavNext />
          <main id="main-content" className="min-h-screen">
            {children}
          </main>
          <AppFooter />
        </Providers>
      </body>
    </html>
  );
}

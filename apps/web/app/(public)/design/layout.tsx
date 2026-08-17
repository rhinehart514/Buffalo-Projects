import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";

import { SurfaceProviders } from "../../surface-providers";

import "@/styles/buffalo-foundation.css";

const clashDisplay = localFont({
  src: "../../fonts/ClashDisplay-Variable.woff2",
  variable: "--font-clash-display",
  display: "swap",
});

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function DesignLabLayout({ children }: { children: ReactNode }) {
  return (
    <SurfaceProviders>
      <div className={clashDisplay.variable}>{children}</div>
    </SurfaceProviders>
  );
}

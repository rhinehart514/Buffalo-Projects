import { Funnel_Display, Funnel_Sans, Geist_Mono } from "next/font/google";

/*
 * The canvas type Jacob picked on 2026-12-09 ("A with C's type"): Funnel
 * Display for names, Funnel Sans for everything read, Geist Mono for labels
 * and figures. Loaded only where a screen has moved to the canvas system.
 */
export const funnelDisplay = Funnel_Display({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-funnel-display",
  display: "swap",
});

export const funnelSans = Funnel_Sans({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-funnel-sans",
  display: "swap",
});

export const geistMono = Geist_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-geist-mono",
  display: "swap",
});

/** Class names that define the three variables on one subtree. */
export const canvasFonts = [
  funnelDisplay.variable,
  funnelSans.variable,
  geistMono.variable,
].join(" ");

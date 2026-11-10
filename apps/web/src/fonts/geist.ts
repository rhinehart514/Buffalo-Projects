import { Geist, Geist_Mono } from "next/font/google";

/** Words on the profile screens. */
export const geist = Geist({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-geist",
});

/** Every number, time, key and unit on the profile screens: tabular. */
export const geistMono = Geist_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-geist-mono",
});

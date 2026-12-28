import { Geist, Geist_Mono } from "next/font/google";

/*
 * The site's faces: Geist for everything read or pressed, titles included,
 * and Geist Mono for figures in a column. The root layout loads both;
 * foundations.css reads the variables.
 */
export const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

export const geistMono = Geist_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-geist-mono",
  display: "swap",
});

/** Class names that define both variables on the document. */
export const siteFonts = [geist.variable, geistMono.variable].join(" ");

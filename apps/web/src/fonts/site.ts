import { Cal_Sans, Geist, Geist_Mono } from "next/font/google";

/*
 * The site's faces: Cal Sans for names, titles and numbers, Geist for
 * everything read or pressed, Geist Mono for figures in a column. The root
 * layout loads all three; foundations.css reads the variables.
 */
export const calSans = Cal_Sans({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-cal-sans",
  display: "swap",
});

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

/** Class names that define the three variables on the document. */
export const siteFonts = [
  calSans.variable,
  geist.variable,
  geistMono.variable,
].join(" ");

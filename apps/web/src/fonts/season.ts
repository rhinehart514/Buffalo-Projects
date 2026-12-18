import { Caveat, Yellowtail } from "next/font/google";

/*
 * The holiday card's two hands (canvas: Explore · Holiday card + advent
 * calendar): Yellowtail for "Season's" and the envelope's address, Caveat for
 * the handwritten note. Only the card loads them: put `seasonFonts` on its
 * root and read `--font-season-script` and `--font-season-hand`.
 */
export const yellowtail = Yellowtail({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-season-script",
  display: "swap",
});

export const caveat = Caveat({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-season-hand",
  display: "swap",
});

export const seasonFonts = [yellowtail.variable, caveat.variable].join(" ");

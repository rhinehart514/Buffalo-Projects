import { Source_Serif_4 } from "next/font/google";

/** Serif face for long-form reports: headlines, figures' numbers, pull quotes. */
export const editorial = Source_Serif_4({
  subsets: ["latin"],
  variable: "--font-editorial",
  display: "swap",
  style: ["normal", "italic"],
});

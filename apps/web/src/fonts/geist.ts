import { Geist } from "next/font/google";

/** Geist: every UI, body and metadata role. foundations.css reads --font-geist. */
export const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

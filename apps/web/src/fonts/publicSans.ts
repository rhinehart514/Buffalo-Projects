import { Public_Sans } from "next/font/google";

/** Public Sans: every UI, body and metadata role. Made for US public records,
 * which this is. foundations.css reads --font-public-sans. */
export const publicSans = Public_Sans({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-public-sans",
  display: "swap",
});

import { Archivo_Narrow } from "next/font/google";

/** Archivo Narrow: names, titles and hero numbers. One weight; never
 * synthesised bold. foundations.css reads --font-archivo-narrow. */
export const archivoNarrow = Archivo_Narrow({
  subsets: ["latin"],
  weight: "600",
  variable: "--font-archivo-narrow",
  display: "swap",
});

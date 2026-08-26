import type { Metadata } from "next";

import { MapAccents } from "./MapAccents";

export const metadata: Metadata = {
  title: "Map accent study | Buffalo Projects",
  description:
    "A non-indexed study of image, shade, and material accents for the Buffalo Projects Map.",
  robots: { index: false, follow: false },
};

export default function MapAccentsPage() {
  return <MapAccents />;
}

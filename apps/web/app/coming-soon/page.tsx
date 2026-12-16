import type { Metadata } from "next";

import { ComingSoon } from "@/map/ComingSoon";

export const metadata: Metadata = {
  title: { absolute: "Buffalo Projects · Something fun is coming" },
  description: "Back soon with something new for Buffalo.",
  // Every page answers 503 with this screen; the screen itself is not a page to index.
  robots: { index: false, follow: false },
};

export default function ComingSoonPage() {
  return <ComingSoon />;
}

import type { Metadata } from "next";

import { AppleMapOptions } from "./AppleMapOptions";

export const metadata: Metadata = {
  title: "Calm map options — Buffalo Projects",
  description: "Three Apple-inspired, low-blue directions for the public map.",
  robots: { index: false, follow: false },
};

export default function AppleMapOptionsPage() {
  return <AppleMapOptions />;
}

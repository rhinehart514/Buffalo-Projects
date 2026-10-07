import type { Metadata } from "next";

import { VouchesPanel } from "@/vouches/VouchesPanel";

export const metadata: Metadata = {
  title: "Your vouches",
  robots: { index: false, follow: false },
};

export default function VouchesPage() {
  return <VouchesPanel />;
}

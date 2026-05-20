import type { Metadata } from "next";

import { NetworkScreen } from "./NetworkScreen";

export const metadata: Metadata = {
  title: "Your network — Buffalo Projects",
  description: "Builders you follow and what they've shipped lately.",
};

export default function NetworkPage() {
  return <NetworkScreen />;
}

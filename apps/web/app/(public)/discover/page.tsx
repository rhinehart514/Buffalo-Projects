import type { Metadata } from "next";

import { DiscoverLandingScreen } from "./DiscoverSearchScreen";

export const metadata: Metadata = {
  title: "AI Builder Discovery | Buffalo Projects",
  description:
    "Find Buffalo Projects builders by shipped proof, evidence signals, and builder consent.",
};

export default function DiscoverPage() {
  return <DiscoverLandingScreen />;
}

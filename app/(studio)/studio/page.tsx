import type { Metadata } from "next";

import { StudioShelfScreen } from "./screen";

export const metadata: Metadata = {
  title: "Studio • Buffalo Projects",
  description:
    "Manage your project canvases, publish gates, and mentor interactions in one place.",
};

export default function StudioPage() {
  return <StudioShelfScreen />;
}

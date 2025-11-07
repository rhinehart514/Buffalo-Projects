import type { Metadata } from "next";

import { StudioShelfScreen } from "./screen";

export const metadata: Metadata = {
  title: "Workspace • Buffalo Projects",
  description:
    "Manage your project canvases, publish gates, and progress tracking in one place.",
};

export default function WorkspacePage() {
  return <StudioShelfScreen />;
}

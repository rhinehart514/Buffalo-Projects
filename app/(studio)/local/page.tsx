import type { Metadata } from "next";

import { LocalWorkspaceScreen } from "./LocalWorkspaceScreen";

export const metadata: Metadata = {
  title: "Local Workspace • Buffalo Projects",
  description:
    "Work on Buffalo Projects canvases locally without Firebase. Sync when you sign in.",
};

export default function LocalWorkspacePage() {
  return <LocalWorkspaceScreen />;
}

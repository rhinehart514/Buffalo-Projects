import type { Metadata } from "next";

import { DiscoverWorkspaceScreen } from "./WorkspaceScreen";

export const metadata: Metadata = {
  title: "Discovery Workspace | Buffalo Projects",
  description:
    "Manage Buffalo Projects discovery saved searches, saved builders, contact requests, and API access.",
};

export default function DiscoverWorkspacePage() {
  return <DiscoverWorkspaceScreen />;
}

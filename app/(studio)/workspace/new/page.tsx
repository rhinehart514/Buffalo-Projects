import type { Metadata } from "next";

import { StudioNewScreen } from "./screen";

export const metadata: Metadata = {
  title: "Add Project • Buffalo Projects",
  description:
    "Add your project to Buffalo's directory. Publish immediately or develop your idea over time with workspace tools.",
};

export default function WorkspaceNewPage() {
  return <StudioNewScreen />;
}

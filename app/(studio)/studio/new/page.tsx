import type { Metadata } from "next";

import { StudioNewScreen } from "./screen";

export const metadata: Metadata = {
  title: "Create Project • Buffalo Projects",
  description:
    "Draft a new project canvas with publish gates, featured evidence, and asks.",
};

export default function StudioNewPage() {
  return <StudioNewScreen />;
}

import type { Metadata } from "next";

import { PublicProjectsScreen } from "./PublicProjectsScreen";

export const metadata: Metadata = {
  title: "Projects • Buffalo Projects",
  description:
    "Browse Buffalo’s public projects, pivots, and builders sharing their journey.",
};

export default function ProjectsPage() {
  return <PublicProjectsScreen />;
}

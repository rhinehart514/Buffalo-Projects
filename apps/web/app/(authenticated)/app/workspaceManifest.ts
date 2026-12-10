import type { MetadataRoute } from "next";

import { installIcon } from "@/icons/installIcons";
import { FOUNDATIONS } from "@/tokens/foundations";

/** Install metadata belongs to the inherited private workspace, not intake. */
export function workspaceManifest(): MetadataRoute.Manifest {
  return {
    name: "Your projects — Buffalo Projects",
    short_name: "Buffalo Projects",
    description:
      "Your projects, checked from their sources, and the agents working on them.",
    start_url: "/projects",
    display: "standalone",
    background_color: FOUNDATIONS.canvas,
    theme_color: FOUNDATIONS.canvas,
    orientation: "portrait-primary",
    categories: ["productivity"],
    icons: [
      installIcon(192, "any"),
      installIcon(192, "maskable"),
      installIcon(512, "any"),
      installIcon(512, "maskable"),
      installIcon(1024, "any"),
    ],
    shortcuts: [
      {
        name: "Open your projects",
        short_name: "Your projects",
        url: "/projects",
        icons: [{ src: "/icons/shortcut-projects.png", sizes: "96x96" }],
      },
    ],
    prefer_related_applications: false,
  };
}

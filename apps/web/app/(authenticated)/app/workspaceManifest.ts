import type { MetadataRoute } from "next";

import { installIcon } from "@/icons/installIcons";
import { BUFFALO_BRAND } from "@/tokens";

/** Install metadata belongs to the inherited private workspace, not intake. */
export function workspaceManifest(): MetadataRoute.Manifest {
  return {
    name: "Your work — Buffalo Projects",
    short_name: "Buffalo Projects",
    description:
      "Keep private projects, shipped work, and public proof together.",
    start_url: "/app",
    display: "standalone",
    background_color: BUFFALO_BRAND.surface.primary,
    theme_color: BUFFALO_BRAND.surface.primary,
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
        name: "Open your work",
        short_name: "Your work",
        url: "/app",
        icons: [{ src: "/icons/shortcut-projects.png", sizes: "96x96" }],
      },
    ],
    prefer_related_applications: false,
  };
}

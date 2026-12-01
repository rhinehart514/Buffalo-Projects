import type { MetadataRoute } from "next";

import { installIcon } from "@/icons/installIcons";
import { BUFFALO_BRAND } from "@/tokens";

/**
 * Match the splash background and browser chrome to the dark canvas so the
 * installed app never flashes a white frame on launch.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Buffalo Projects",
    short_name: "Buffalo Projects",
    description:
      "Buffalo Projects helps people build more in Buffalo and Western New York. Explore local Spaces, Organizations, Jobs, and Events.",
    start_url: "/",
    display: "standalone",
    background_color: BUFFALO_BRAND.surface.primary,
    theme_color: BUFFALO_BRAND.surface.primary,
    orientation: "portrait-primary",
    categories: ["productivity", "business"],
    icons: [
      installIcon(192, "any"),
      installIcon(512, "maskable"),
      installIcon(1024, "any"),
    ],
    shortcuts: [
      {
        name: "Events",
        short_name: "Events",
        url: "/events",
        icons: [{ src: "/icons/shortcut-log.png", sizes: "96x96" }],
      },
      {
        name: "Jobs",
        short_name: "Jobs",
        url: "/jobs",
        icons: [{ src: "/icons/shortcut-log.png", sizes: "96x96" }],
      },
      {
        name: "Organizations",
        short_name: "Organizations",
        url: "/organizations",
        icons: [{ src: "/icons/shortcut-projects.png", sizes: "96x96" }],
      },
    ],
    prefer_related_applications: false,
  };
}

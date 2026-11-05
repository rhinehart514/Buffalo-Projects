import type { MetadataRoute } from "next";

import { installIcon } from "@/icons/installIcons";
import { BUFFALO_BRAND } from "@/tokens";

/**
 * PWA manifest (Next 15 Metadata API). Single source of truth — replaces the
 * former static `public/manifest.json`. Served at `/manifest.webmanifest`.
 *
 * Colors follow the inherited workspace's dark-by-default register: the canvas is the
 * `BUFFALO_BRAND.surface.primary`, used for both the
 * splash background and the chrome theme color so the install/splash never
 * flashes a white frame.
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
        name: "Spaces",
        short_name: "Spaces",
        url: "/spaces",
        icons: [{ src: "/icons/shortcut-projects.png", sizes: "96x96" }],
      },
    ],
    prefer_related_applications: false,
  };
}

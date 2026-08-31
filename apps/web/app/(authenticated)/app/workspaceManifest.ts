import type { MetadataRoute } from "next";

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
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-1024.png",
        sizes: "1024x1024",
        type: "image/png",
        purpose: "any",
      },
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

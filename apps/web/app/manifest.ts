import type { MetadataRoute } from "next";

import { BUFFALO_BRAND } from "@/tokens";

/**
 * PWA manifest (Next 15 Metadata API). Single source of truth — replaces the
 * former static `public/manifest.json`. Served at `/manifest.webmanifest`.
 *
 * Colors follow the DESIGN.md dark-by-default doctrine: the canvas is the
 * near-black `#111111` (BUFFALO_BRAND.surface.primary), used for both the
 * splash background and the chrome theme color so the install/splash never
 * flashes a white frame.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Buffalo Projects",
    short_name: "Buffalo Projects",
    description:
      "Claim what you shipped. The self-filling work record for builders in Buffalo and Western New York.",
    start_url: "/app",
    display: "standalone",
    background_color: BUFFALO_BRAND.surface.primary,
    theme_color: BUFFALO_BRAND.surface.primary,
    orientation: "portrait-primary",
    categories: ["productivity", "business"],
    icons: [
      // Adaptive (maskable) + plain (any) variants at each install size. Next's
      // typed Manifest requires one purpose per entry, so the former
      // "any maskable" string is split rather than space-joined.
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
        name: "Open App",
        short_name: "App",
        url: "/app",
        icons: [{ src: "/icons/shortcut-log.png", sizes: "96x96" }],
      },
      {
        name: "New Project",
        short_name: "New",
        url: "/app/projects/new",
        icons: [{ src: "/icons/shortcut-projects.png", sizes: "96x96" }],
      },
    ],
    prefer_related_applications: false,
  };
}

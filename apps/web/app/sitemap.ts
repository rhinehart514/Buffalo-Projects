import type { MetadataRoute } from "next";

import { getSiteUrl } from "@/utils/env";

const STATIC_ROUTES = [
  "/",
  "/events",
  "/legal/terms",
  "/legal/privacy",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getSiteUrl();

  return STATIC_ROUTES.map((path) => ({
    url: `${baseUrl}${path}`,
    changeFrequency: path === "/" || path === "/events" ? "daily" : "monthly",
    priority: path === "/" ? 1 : path === "/events" ? 0.8 : 0.5,
  }));
}

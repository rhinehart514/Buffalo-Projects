import type { MetadataRoute } from "next";

import { getSiteUrl } from "@/utils/env";

const STATIC_ROUTES = [
  "/",
  "/opportunities",
  "/legal/terms",
  "/legal/privacy",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getSiteUrl();
  return STATIC_ROUTES.map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: new Date(),
  }));
}

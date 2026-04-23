import type { Timestamp } from "firebase-admin/firestore";
import type { MetadataRoute } from "next";

import {
  listPublicBuilders,
  listOpportunities,
} from "@/services/acceleratorService";
import { getSiteUrl } from "@/utils/env";

function toDate(value: unknown): Date {
  if (!value) {
    return new Date();
  }
  if (value instanceof Date) {
    return value;
  }
  if (typeof value === "object" && "toDate" in value) {
    return (value as Timestamp).toDate();
  }
  if (typeof value === "number" || typeof value === "string") {
    return new Date(value);
  }
  return new Date();
}

const STATIC_ROUTES = [
  "/",
  "/opportunities",
  "/legal/terms",
  "/legal/privacy",
] as const;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl();

  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: new Date(),
    changeFrequency: path === "/" ? "daily" : "monthly",
    priority: path === "/" ? 1 : 0.5,
  }));

  const [builders, opportunities] = await Promise.all([
    listPublicBuilders().catch(() => []),
    listOpportunities(true).catch(() => []),
  ]);

  const builderEntries: MetadataRoute.Sitemap = builders
    .filter((b) => b.handle)
    .map((builder) => ({
      url: `${baseUrl}/b/${builder.handle}`,
      lastModified: toDate(builder.lastActiveAt),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    }));

  const opportunityEntries: MetadataRoute.Sitemap = opportunities.map(
    (opp) => ({
      url: `${baseUrl}/opportunities/${opp.id}`,
      lastModified: toDate(opp.createdAt),
      changeFrequency: "weekly" as const,
      priority: 0.6,
    }),
  );

  return [...staticEntries, ...builderEntries, ...opportunityEntries];
}

import type { MetadataRoute } from "next";

import { publicPageIndex } from "./publicPageIndex";

import { isGooglePage } from "@/lib/googlePages";
import { sitemapEntries } from "@/lib/publicPages";

export const revalidate = 3600;

/** The chosen pages that have something on them today. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = await publicPageIndex();
  return sitemapEntries(pages.filter(({ path }) => isGooglePage(path)));
}

import type { Metadata, MetadataRoute } from "next";

export const PUBLIC_SITE_URL = "https://buffaloprojects.com";

export function publicPageUrl(path: string): string {
  return `${PUBLIC_SITE_URL}${path}`;
}

/** A domain owns its canonical path, publication dates and discovery copy. */
export interface PublicPageDescriptor {
  path: string;
  lastModified?: string | Date;
  changeFrequency?: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority?: number;
  discovery?: {
    llms?: { label: string; description: string };
    agents?: { label: string };
  };
}

export function sitemapEntries(
  pages: readonly PublicPageDescriptor[],
): MetadataRoute.Sitemap {
  return pages.map(({ path, discovery: _discovery, ...entry }) => ({
    url: publicPageUrl(path),
    ...entry,
  }));
}

type PublicMetadataInput = Metadata & {
  path?: string;
  share?: {
    title: string;
    description: string;
    image: { url: string; width?: number; height?: number; alt?: string };
    locale?: string;
  };
};

/** Page content and publication decisions stay with the caller. */
export function publicPageMetadata({
  path,
  share,
  ...metadata
}: PublicMetadataInput): Metadata {
  if (path !== undefined) {
    metadata.alternates = {
      ...metadata.alternates,
      canonical: publicPageUrl(path),
    };
  }
  if (share) {
    const openGraph: NonNullable<Metadata["openGraph"]> = {
      title: share.title,
      description: share.description,
      siteName: "Buffalo Projects",
      type: "website",
      images: [share.image],
      ...metadata.openGraph,
    };
    if (path !== undefined) {
      openGraph.url = publicPageUrl(path);
    }
    if (share.locale !== undefined) {
      openGraph.locale = share.locale;
    }
    metadata.openGraph = openGraph;
    metadata.twitter = {
      card: "summary_large_image",
      title: share.title,
      description: share.description,
      images: [share.image.url],
      ...metadata.twitter,
    };
  }
  return metadata;
}

export function llmsPageLinks(pages: readonly PublicPageDescriptor[]): string {
  return pages
    .flatMap((page) =>
      page.discovery?.llms
        ? [
            `- [${page.discovery.llms.label}](${publicPageUrl(page.path)}): ${page.discovery.llms.description}`,
          ]
        : [],
    )
    .join("\n");
}

export function agentPageLinks(pages: readonly PublicPageDescriptor[]): string {
  return pages
    .flatMap((page) =>
      page.discovery?.agents
        ? [`- ${page.discovery.agents.label}: ${publicPageUrl(page.path)}`]
        : [],
    )
    .join("\n");
}

import type { Metadata, MetadataRoute } from "next";

export const PUBLIC_SITE_URL = "https://buffaloprojects.com";

export function publicPageUrl(path: string): string {
  return `${PUBLIC_SITE_URL}${path}`;
}

/**
 * A page link an agent hands to a person, marked `via=mcp` so an arrival
 * from an agent's answer can be counted apart from other visits, with no
 * personal data. Pages keep their canonical URL without it.
 */
export function agentPageUrl(path: string): string {
  return `${PUBLIC_SITE_URL}${path}${path.includes("?") ? "&" : "?"}via=mcp`;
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
  // Google ignores changefreq and priority; dropping them cuts the sitemap by
  // about a third (7,000+ URLs). Descriptors keep them for other readers.
  return pages.map(({ path, lastModified }) => {
    const entry: MetadataRoute.Sitemap[number] = { url: publicPageUrl(path) };
    if (lastModified !== undefined) {
      entry.lastModified = lastModified;
    }
    return entry;
  });
}

type PublicMetadataInput = Metadata & {
  path?: string;
  share?: {
    title: string;
    description: string;
    /** Null when an `opengraph-image` file next to the page is the preview. */
    image: {
      url: string;
      width?: number;
      height?: number;
      alt?: string;
    } | null;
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
      ...metadata.openGraph,
    };
    if (share.image && !metadata.openGraph?.images) {
      openGraph.images = [share.image];
    }
    if (path !== undefined) {
      openGraph.url = publicPageUrl(path);
    }
    if (share.locale !== undefined) {
      openGraph.locale = share.locale;
    }
    metadata.openGraph = openGraph;
    const twitter: NonNullable<Metadata["twitter"]> = {
      card: "summary_large_image",
      title: share.title,
      description: share.description,
      ...metadata.twitter,
    };
    if (share.image && !metadata.twitter?.images) {
      twitter.images = [share.image.url];
    }
    metadata.twitter = twitter;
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

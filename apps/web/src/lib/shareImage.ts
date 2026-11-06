import { publicPageUrl } from "./publicPages";

/**
 * The site-wide link preview. A page that sets its own `openGraph` replaces
 * the root layout's, image included, so pages without their own image name
 * this one. Pages with an `opengraph-image` file next to them must not: an
 * explicit image here would override the generated one.
 */
export const SITE_SHARE_IMAGE = {
  url: publicPageUrl("/og-image.png"),
  width: 1200,
  height: 630,
  alt: "Buffalo Projects",
} as const;

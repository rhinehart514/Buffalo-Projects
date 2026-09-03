import { normalizeExactHttpsOrigin } from "./origins";

export const EMBED_CLIENT_PATH = "/embed/client.js";

export type EmbedClientResourceType = "organization" | "space" | "cohort";

export interface EmbedClientOptions {
  resourceType: EmbedClientResourceType;
  resourceId: string;
  hostOrigin?: string;
  title?: string;
}

const RESOURCE_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const RESOURCE_TYPES = new Set<EmbedClientResourceType>([
  "organization",
  "space",
  "cohort",
]);

export function buildEmbedIframeUrl(
  options: EmbedClientOptions,
  fallbackHost = "https://buffaloprojects.com",
): string | null {
  if (
    !RESOURCE_TYPES.has(options.resourceType) ||
    !RESOURCE_ID_PATTERN.test(options.resourceId)
  ) {
    return null;
  }
  const host = normalizeExactHttpsOrigin(options.hostOrigin ?? fallbackHost);
  if (!host) {
    return null;
  }
  const plural = `${options.resourceType}s`;
  return `${host}/embed/${plural}/${encodeURIComponent(options.resourceId)}`;
}

export function createEmbedIframe(
  documentRef: Document,
  options: EmbedClientOptions,
): HTMLIFrameElement | null {
  const src = buildEmbedIframeUrl(options);
  if (!src) {
    return null;
  }
  const iframe = documentRef.createElement("iframe");
  iframe.src = src;
  iframe.title = options.title ?? "Buffalo Projects embed";
  iframe.loading = "lazy";
  iframe.referrerPolicy = "strict-origin-when-cross-origin";
  iframe.setAttribute(
    "style",
    "display:block;width:100%;min-height:220px;border:0",
  );
  return iframe;
}

/** Markup contract for script/Web Component integrations. */
export function embedElementMarkup(options: EmbedClientOptions): string {
  if (
    !RESOURCE_TYPES.has(options.resourceType) ||
    !RESOURCE_ID_PATTERN.test(options.resourceId)
  ) {
    return "";
  }
  const escapedId = options.resourceId;
  return `<buffalo-embed resource-type="${options.resourceType}" resource-id="${escapedId}"></buffalo-embed>`;
}

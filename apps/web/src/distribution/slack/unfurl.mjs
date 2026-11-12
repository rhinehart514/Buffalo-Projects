import { URL } from "node:url";
const { fetch, AbortSignal } = globalThis;

const HOSTS = new Set(["buffaloprojects.com", "www.buffaloprojects.com"]);
/** Public record pages that get a preview. People's profiles are excluded. */
const TARGETS = [
  [/^\/jobs\/[a-z0-9-]+\/?$/, "Job"],
  [/^\/events\/[a-z0-9-]+\/?$/, "Event"],
  [/^\/exhibits\/[A-Za-z0-9_-]+\/?$/, "Project"],
  [/^\/asks\/[A-Za-z0-9_-]+\/?$/, "Project ask"],
];

/** `{url, label}` for a link we preview, or null. */
export function linkTarget(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (
    url.protocol !== "https:" ||
    !HOSTS.has(url.hostname) ||
    url.username ||
    url.password
  )
    return null;
  const target = TARGETS.find(([pattern]) => pattern.test(url.pathname));
  if (!target) return null;
  url.hash = "";
  url.search = "";
  return { url: url.href, label: target[1] };
}

const decode = (value) =>
  value
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

function meta(html, name) {
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const key = tag.match(/\b(?:property|name)=["']([^"']+)["']/i)?.[1];
    if (key?.toLowerCase() !== name) continue;
    const content = tag.match(/\bcontent=["']([^"']*)["']/i)?.[1];
    if (content) return decode(content).trim();
  }
  return null;
}

/** The page's own published title, description and image. Nothing inferred. */
export async function readPreview(target, fetcher = fetch) {
  const response = await fetcher(target.url, {
    headers: { Accept: "text/html" },
    redirect: "follow",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Page unavailable");
  if (response.url && !linkTarget(response.url))
    throw new Error("Page moved off a previewed path");
  const html = (await response.text()).slice(0, 600000);
  const title =
    meta(html, "og:title") || html.match(/<title>([^<]*)<\/title>/i)?.[1];
  if (!title) throw new Error("Page has no title");
  const image = meta(html, "og:image");
  let safeImage = null;
  try {
    safeImage =
      image && new URL(image).protocol === "https:"
        ? new URL(image).href
        : null;
  } catch {
    safeImage = null;
  }
  return {
    url: target.url,
    label: target.label,
    title: decode(title).trim(),
    description: meta(html, "og:description") || meta(html, "description"),
    image: safeImage,
  };
}

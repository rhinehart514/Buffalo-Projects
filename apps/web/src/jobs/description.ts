import { createHash } from "node:crypto";

import { htmlToMarkdown } from "@/services/pageText";

/** A collected description (HTML, escaped HTML, or text) as Markdown. */
export function descriptionMarkdown(description: string): string {
  const html = /&lt;[a-z]/i.test(description)
    ? description
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/&amp;/gi, "&")
    : description;
  return /<[a-z][^>]*>/i.test(html)
    ? htmlToMarkdown(`<main>${html}</main>`, "https://example.invalid/")
    : html.trim();
}

/** Identifies the description text facts were read from. */
export function descriptionHash(markdown: string): string {
  return createHash("sha256").update(markdown).digest("hex");
}

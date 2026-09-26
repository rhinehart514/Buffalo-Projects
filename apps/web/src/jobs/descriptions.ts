import type { JobDescription } from "./descriptionsSchema";
import type { PublishedJob } from "./schema";

import { htmlToMarkdown } from "@/services/pageText";

/**
 * Hiring systems send plain text, HTML, or entity-escaped HTML. All three
 * become Markdown, the one form the facts model and the job page both read.
 */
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

/**
 * This run's text wins. A job kept from an earlier run (its source was not
 * collected, or sent no text this time) keeps the text it was published with.
 * Jobs no longer published drop out.
 */
export function publishedDescriptions(
  jobs: readonly Pick<PublishedJob, "id" | "description">[],
  previous: readonly JobDescription[],
): JobDescription[] {
  const previousText = new Map(previous.map(({ id, text }) => [id, text]));
  const descriptions: JobDescription[] = [];
  for (const { id, description } of jobs) {
    if (!id) {
      continue;
    }
    const text = description?.trim()
      ? descriptionMarkdown(description)
      : previousText.get(id);
    if (text) {
      descriptions.push({ id, text });
    }
  }
  return descriptions;
}

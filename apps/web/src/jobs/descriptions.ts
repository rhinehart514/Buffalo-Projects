import { descriptionMarkdown } from "./description";
import type { JobDescription } from "./descriptionsSchema";
import type { PublishedJob } from "./schema";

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

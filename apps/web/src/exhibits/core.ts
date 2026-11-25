import { createHash } from "node:crypto";

import type { ExhibitRecord } from "./contracts";

/**
 * What a reader sees of an approved exhibit. The follow-up ask is linked only
 * while it is itself public (`askIsPublic`); an exhibit stays approved when
 * its ask ends, and simply stops pointing at it.
 */
export function publicExhibit(exhibit: ExhibitRecord, askIsPublic = true) {
  if (
    exhibit.publication !== "published" ||
    !exhibit.approvedAt ||
    exhibit.sourceFingerprint !== exhibitFingerprint(exhibit)
  ) {
    return null;
  }
  return {
    id: exhibit.id,
    revision: exhibit.revision,
    title: exhibit.title,
    format: exhibit.details.format,
    question: exhibit.details.question,
    before: exhibit.details.before,
    now: exhibit.details.now,
    learned: exhibit.details.learned,
    nextNeed: exhibit.details.nextNeed,
    demoUrl: exhibit.details.demoUrl,
    allowScienceFairDisplay: exhibit.details.allowScienceFairDisplay,
    evidence: exhibit.evidence.map((evidence) => ({
      title: evidence.title,
      links: evidence.links,
    })),
    askUrl:
      exhibit.askId && askIsPublic
        ? `https://buffaloprojects.com/asks/${exhibit.askId}`
        : null,
    approvedAt: exhibit.approvedAt,
    url: `https://buffaloprojects.com/exhibits/${exhibit.id}`,
  };
}

/**
 * What the owner approved: every word a reader is shown, the Project's name
 * as it stood and the ask it points to. Work evidence is checked separately,
 * against the entries themselves.
 */
export function exhibitFingerprint(
  exhibit: Pick<ExhibitRecord, "title" | "details" | "evidence" | "askId">,
): string {
  const { details } = exhibit;
  return createHash("sha256")
    .update(
      JSON.stringify([
        exhibit.title,
        [
          details.format,
          details.question,
          details.before,
          details.now,
          details.learned,
          details.nextNeed,
          details.demoUrl,
          details.allowScienceFairDisplay,
        ],
        exhibit.evidence.map(({ title, links }) => [title, links]),
        exhibit.askId,
      ]),
    )
    .digest("hex");
}

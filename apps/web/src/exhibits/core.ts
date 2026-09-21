import type { ExhibitRecord } from "./contracts";

export function publicExhibit(exhibit: ExhibitRecord) {
  if (exhibit.publication !== "published" || !exhibit.approvedAt) {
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
    askUrl: exhibit.askId
      ? `https://buffaloprojects.com/asks/${exhibit.askId}`
      : null,
    approvedAt: exhibit.approvedAt,
    url: `https://buffaloprojects.com/exhibits/${exhibit.id}`,
  };
}

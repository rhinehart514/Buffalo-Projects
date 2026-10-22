import { describe, expect, it } from "vitest";

import { internshipSections } from "./internshipSections";

import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { STUDY_AREAS } from "@/jobs/studyAreas";

describe("internshipSections", () => {
  it("sorts every published student opening into one section or the unplaced list", () => {
    const now = new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
    const { sections, unplaced, checkedAt } = internshipSections({ now });

    expect(checkedAt).toBe(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
    expect(sections.map((section) => section.slug)).toEqual(
      STUDY_AREAS.map((area) => area.slug),
    );
    const placed = sections.flatMap((section) => [
      ...section.internships,
      ...section.earlyCareer,
    ]);
    const paths = [...placed, ...unplaced].map((opening) => opening.path);
    expect(new Set(paths).size).toBe(paths.length);
    expect(placed.length).toBeGreaterThan(unplaced.length);
    for (const section of sections) {
      expect(section.internships.every((o) => o.track === "internship")).toBe(
        true,
      );
      expect(section.earlyCareer.every((o) => o.track === "early-career")).toBe(
        true,
      );
    }
    expect(
      sections.find((section) => section.slug === "software-data")?.internships
        .length,
    ).toBeGreaterThan(0);
  });
});

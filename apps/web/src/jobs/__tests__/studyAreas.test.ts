import { describe, expect, it } from "vitest";

import { PUBLISHED_JOBS_SNAPSHOT } from "../publishedSnapshot";
import { studentOpportunity } from "../studentTracks";
import {
  STUDY_AREA_SLUGS,
  studyAreaBySlug,
  studyAreaForTitle,
  studyAreaOf,
} from "../studyAreas";

describe("study areas", () => {
  it("sorts titles by the work, not the employer's industry", () => {
    expect(
      studyAreaForTitle("Full Stack Software Engineering Intern – Summer 2027"),
    ).toBe("software-data");
    expect(studyAreaForTitle("Tax Intern, January 2027 - Summer 2027")).toBe(
      "business",
    );
    expect(studyAreaForTitle("Tops Pharmacy Intern - All Levels")).toBe(
      "health-science",
    );
    expect(studyAreaForTitle("Intern, Electrical Engineering")).toBe(
      "engineering",
    );
    expect(studyAreaForTitle("Design Assurance Engineer I")).toBe(
      "engineering",
    );
    expect(studyAreaForTitle("Video Production Intern")).toBe("design-media");
    expect(studyAreaForTitle("Social Media Intern")).toBe("design-media");
    expect(studyAreaForTitle("Social Work Intern")).toBe("community");
    expect(studyAreaForTitle("Graphic Design Intern")).toBe("design-media");
    expect(studyAreaForTitle("Summer Camp Counselor")).toBe("community");
    expect(studyAreaForTitle("Intern")).toBeNull();
  });

  it("looks areas up by slug", () => {
    expect(studyAreaBySlug("business")?.label).toBe(
      "Business, finance and operations",
    );
    expect(studyAreaBySlug("nope")).toBeNull();
    expect(new Set(STUDY_AREA_SLUGS).size).toBe(STUDY_AREA_SLUGS.length);
  });

  it("places most student openings in the published snapshot", () => {
    const student = PUBLISHED_JOBS_SNAPSHOT.jobs.filter(
      (job) => studentOpportunity(job) !== null,
    );
    const placed = student.filter((job) => studyAreaOf(job) !== null);
    expect(student.length).toBeGreaterThan(0);
    expect(placed.length / student.length).toBeGreaterThan(0.8);
  });
});

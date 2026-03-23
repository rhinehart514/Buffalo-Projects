import { describe, it, expect } from "vitest";
import { WEEK_CURRICULUM, WEEK_PROMPTS } from "../accelerator";
import type { Week } from "../accelerator";

const ALL_WEEKS: Week[] = [1, 2, 3, 4, 5];
const TRACKS = ["builder", "operator"] as const;

// =====================================================================
// WEEK_CURRICULUM
// =====================================================================
describe("WEEK_CURRICULUM", () => {
  it("has entries for all 5 weeks", () => {
    for (const week of ALL_WEEKS) {
      expect(WEEK_CURRICULUM[week]).toBeDefined();
    }
  });

  it("has both builder and operator tracks for every week", () => {
    for (const week of ALL_WEEKS) {
      for (const track of TRACKS) {
        expect(WEEK_CURRICULUM[week][track]).toBeDefined();
      }
    }
  });

  it("has non-empty title for every entry", () => {
    for (const week of ALL_WEEKS) {
      for (const track of TRACKS) {
        const entry = WEEK_CURRICULUM[week][track];
        expect(entry.title).toBeTruthy();
        expect(entry.title.length).toBeGreaterThan(0);
      }
    }
  });

  it("has non-empty description for every entry", () => {
    for (const week of ALL_WEEKS) {
      for (const track of TRACKS) {
        const entry = WEEK_CURRICULUM[week][track];
        expect(entry.description).toBeTruthy();
        expect(entry.description.length).toBeGreaterThan(0);
      }
    }
  });

  it("has at least one topic for every entry", () => {
    for (const week of ALL_WEEKS) {
      for (const track of TRACKS) {
        const entry = WEEK_CURRICULUM[week][track];
        expect(entry.topics.length).toBeGreaterThan(0);
        // Every topic should be non-empty
        for (const topic of entry.topics) {
          expect(topic.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("has non-empty deliverable for every entry", () => {
    for (const week of ALL_WEEKS) {
      for (const track of TRACKS) {
        const entry = WEEK_CURRICULUM[week][track];
        expect(entry.deliverable).toBeTruthy();
        expect(entry.deliverable.length).toBeGreaterThan(0);
      }
    }
  });

  it("has fresh/building guidance for builder track entries where provided", () => {
    // Builder entries for weeks 1-4 should have fresh and building fields
    for (const week of [1, 2, 3, 4] as Week[]) {
      const entry = WEEK_CURRICULUM[week].builder;
      if (entry.fresh !== undefined) {
        expect(entry.fresh.length).toBeGreaterThan(0);
      }
      if (entry.building !== undefined) {
        expect(entry.building.length).toBeGreaterThan(0);
      }
    }
  });

  it("week 5 exists for both tracks", () => {
    expect(WEEK_CURRICULUM[5].builder.title).toContain("Demo Day");
    expect(WEEK_CURRICULUM[5].operator.title).toContain("Storytelling");
  });
});

// =====================================================================
// WEEK_PROMPTS
// =====================================================================
describe("WEEK_PROMPTS", () => {
  it("has entries for all 5 weeks", () => {
    for (const week of ALL_WEEKS) {
      expect(WEEK_PROMPTS[week]).toBeDefined();
    }
  });

  it("has both builder and operator tracks for every week", () => {
    for (const week of ALL_WEEKS) {
      for (const track of TRACKS) {
        expect(WEEK_PROMPTS[week][track]).toBeDefined();
      }
    }
  });

  it("has non-empty title for every entry", () => {
    for (const week of ALL_WEEKS) {
      for (const track of TRACKS) {
        expect(WEEK_PROMPTS[week][track].title.length).toBeGreaterThan(0);
      }
    }
  });

  it("has non-empty prompt for every entry", () => {
    for (const week of ALL_WEEKS) {
      for (const track of TRACKS) {
        expect(WEEK_PROMPTS[week][track].prompt.length).toBeGreaterThan(0);
      }
    }
  });

  it("has non-empty deliverable for every entry", () => {
    for (const week of ALL_WEEKS) {
      for (const track of TRACKS) {
        expect(WEEK_PROMPTS[week][track].deliverable.length).toBeGreaterThan(0);
      }
    }
  });

  it("titles are consistent between WEEK_CURRICULUM and WEEK_PROMPTS", () => {
    for (const week of ALL_WEEKS) {
      for (const track of TRACKS) {
        expect(WEEK_PROMPTS[week][track].title).toBe(
          WEEK_CURRICULUM[week][track].title,
        );
      }
    }
  });

  it("deliverables are consistent between WEEK_CURRICULUM and WEEK_PROMPTS", () => {
    for (const week of ALL_WEEKS) {
      for (const track of TRACKS) {
        expect(WEEK_PROMPTS[week][track].deliverable).toBe(
          WEEK_CURRICULUM[week][track].deliverable,
        );
      }
    }
  });
});

import { describe, expect, it } from "vitest";

import { MOVES_ON, nextWords } from "./ProjectStage";

import {
  productState,
  type ProductStateInput,
} from "@/projectImport/productState";

const NOW = Date.parse("2026-11-15T18:00:00Z");

const NOTHING: ProductStateInput = {
  nowMs: NOW,
  hasRepo: false,
  address: null,
  siteStatus: null,
  siteCheckedAt: null,
  deploy: null,
  commits30d: 0,
  lastCommitAt: null,
  pushedAt: null,
  opens: [],
  answers: [],
  checks: [],
};

describe("nextWords", () => {
  it("says what moves a named idea on to Building", () => {
    const idea = productState(NOTHING);
    expect(idea.stage).toBe("idea");
    expect(nextWords(idea)).toBe(MOVES_ON.building);
  });

  it("says what moves a project with an address on to Live", () => {
    const building = productState({
      ...NOTHING,
      address: "https://example.com/shop",
    });
    expect(building.stage).toBe("building");
    expect(nextWords(building)).toBe(MOVES_ON.live);
  });

  it("never uses words only coders know", () => {
    for (const words of Object.values(MOVES_ON)) {
      expect(words).not.toMatch(/\b(repo|deploy|domain|commit)/i);
    }
  });
});

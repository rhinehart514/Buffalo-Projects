import { describe, expect, it } from "vitest";

import { candidatePairs, overlapCoefficient, tokenSet } from "./candidatePairs";

describe("candidate pairs", () => {
  it("tokenizes without accents, punctuation, or stopwords", () => {
    expect([...tokenSet("Isaías González-Soto Branch & the Library")]).toEqual([
      "isaias",
      "gonzalez",
      "soto",
      "branch",
      "library",
    ]);
    expect([...tokenSet("Buffalo Rust Meetup", ["buffalo"])]).toEqual([
      "rust",
      "meetup",
    ]);
  });

  it("scores shared tokens against the smaller set", () => {
    expect(
      overlapCoefficient(
        tokenSet("Research to Resume Skillshop"),
        tokenSet("Research to Resume Skillshop Online"),
      ),
    ).toEqual({ shared: 3, score: 1 });
  });

  // The module is record-agnostic: jobs can block by employer the same way.
  interface Posting {
    source: string;
    employer: string;
    title: string;
  }
  const postings: Posting[] = [
    { source: "workday", employer: "M&T", title: "Senior Data Engineer" },
    { source: "43north", employer: "M&T", title: "Data Engineer, Senior" },
    { source: "workday", employer: "M&T", title: "Senior Data Analyst" },
    { source: "43north", employer: "Moog", title: "Senior Data Engineer" },
  ];

  it("pairs only items in the same block from different sources", () => {
    const pairs = candidatePairs(postings, {
      block: (posting) => posting.employer,
      source: (posting) => posting.source,
      tokens: (posting) => tokenSet(posting.title),
      minScore: 0.9,
      minShared: 2,
    });

    expect(
      pairs.map((pair) => [pair.left.title, pair.right.title, pair.score]),
    ).toEqual([["Senior Data Engineer", "Data Engineer, Senior", 1]]);
  });

  it("lets a deterministic veto remove a pair before any judge sees it", () => {
    const pairs = candidatePairs(postings, {
      block: (posting) => posting.employer,
      source: (posting) => posting.source,
      tokens: (posting) => tokenSet(posting.title),
      minScore: 0.5,
      minShared: 2,
      compatible: (left, right) =>
        left.title.includes("Engineer") === right.title.includes("Engineer"),
    });

    expect(pairs).toHaveLength(1);
  });
});

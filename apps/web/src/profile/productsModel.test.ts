import { describe, expect, it } from "vitest";

import { teamProducts } from "./productsModel";
import type { ProjectRow } from "./tableModel";

import {
  productState,
  type ProductStateInput,
} from "@/projectImport/productState";

const NOW = Date.parse("2026-11-13T18:00:00Z");
const base: ProductStateInput = {
  nowMs: NOW,
  hasRepo: false,
  address: null,
  siteStatus: null,
  siteCheckedAt: null,
  deploy: null,
  commits30d: 0,
  lastCommitAt: null,
  pushedAt: new Date(NOW - 3_600_000).toISOString(),
  opens: [],
  answers: [],
  checks: [],
};

function row(
  name: string,
  input: Partial<ProductStateInput>,
  over: Partial<ProjectRow> = {},
): ProjectRow {
  // SAFETY: only the fields the model reads are filled in.
  return {
    id: name,
    projectId: name,
    name,
    owner: null,
    needsYou: false,
    next: { text: "", tone: "quiet" },
    sharing: { level: "team", word: "Team", tone: "ink", team: [], named: [] },
    product: productState({ ...base, ...input }),
    ...over,
  } as ProjectRow;
}

describe("teamProducts", () => {
  it("groups projects by state in path order and leaves empty groups out", () => {
    const groups = teamProducts([
      row("Shop", { address: "https://shop.test", siteStatus: 200 }),
      row("Seed", {}),
      row("Tool", { hasRepo: true, commits30d: 3 }),
    ]);
    expect(groups.map((group) => group.word)).toEqual([
      "Idea",
      "Building",
      "Live",
    ]);
  });

  it("keeps private projects out and a teammate's in", () => {
    const groups = teamProducts([
      row(
        "Mine",
        {},
        {
          sharing: {
            level: "private",
            word: "Private",
            tone: "quiet",
            team: [],
            named: [],
          },
        },
      ),
      row(
        "Theirs",
        { hasRepo: true, commits30d: 1 },
        {
          owner: { name: "Maya Chen", initials: "MC", photo: null },
          sharing: {
            level: "team",
            word: "Team",
            tone: "ink",
            team: [],
            named: [],
          },
        },
      ),
    ]);
    expect(
      groups.flatMap((group) => group.lines.map((line) => line.row.name)),
    ).toEqual(["Theirs"]);
    expect(groups[0]?.lines[0]?.who).toBe("Maya’s move");
  });

  it("says it is your move when the row needs you, and only the wait otherwise", () => {
    const [group] = teamProducts([
      row(
        "Waiting",
        {},
        { next: { text: "Waiting to hear from Sam", tone: "waiting" } },
      ),
      row(
        "Asked",
        {},
        {
          needsYou: true,
          next: { text: "Sam asked a question", tone: "yours" },
        },
      ),
    ]);
    expect(group?.lines.map((line) => `${line.who}: ${line.text}`)).toEqual([
      "Your move: Sam asked a question",
      ": Waiting to hear from Sam",
    ]);
  });

  it("drops the row about what is no project", () => {
    expect(
      teamProducts([row("Else", {}, { projectId: undefined, product: null })]),
    ).toEqual([]);
  });
});

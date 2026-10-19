import { describe, expect, it } from "vitest";

import { extractSkillEvidence } from "../extract";
import { emptyDecision, type SkillDecision } from "../model";
import {
  evidenceVisibleTo,
  resolveOwnSkills,
  shownSkillsForReader,
  type VouchForSkills,
} from "../resolve";

import { entry } from "./fixtures";

const NOW = "2026-10-07T12:00:00.000Z";
const entries = [
  entry({
    id: "solder",
    title: "Soldered the sensor onto the board",
    visibility: "public",
    projectId: "air",
  }),
  entry({ id: "sql-private", title: "Wrote the weekly averages in SQL" }),
  entry({ id: "excel", title: "Exported readings to Excel for Dana" }),
];
const evidence = extractSkillEvidence(entries);

function decision(skill: string, patch: Partial<SkillDecision>): SkillDecision {
  return { ...emptyDecision(skill, NOW), ...patch };
}

const vouch: VouchForSkills = {
  id: "v1",
  authorName: "Dana",
  authorRole: "Neighbor",
  projectId: "air",
  text: "Avery did the soldering for every stop.",
  contribution: null,
  outcome: null,
  completedAt: new Date(NOW),
  visible: true,
};

function view(decisions: SkillDecision[], vouches: VouchForSkills[] = []) {
  return resolveOwnSkills({
    evidence,
    decisions,
    vouches,
    entriesRead: 3,
    projectsRead: 1,
  });
}

describe("resolveOwnSkills", () => {
  it("starts with everything as a private suggestion", () => {
    const result = view([]);
    expect(result.suggested.map((skill) => skill.skill).sort()).toEqual([
      "excel",
      "soldering",
      "sql",
    ]);
    expect(result.shown).toEqual([]);
  });

  it("confirms on the strength axis and keeps audience separate", () => {
    const result = view([decision("soldering", { confirmedAt: NOW })], [vouch]);
    const [soldering] = result.shown;
    expect(soldering).toMatchObject({
      skill: "soldering",
      strength: "vouched",
      audiences: [],
    });
    expect(soldering?.vouches[0]?.quote).toBe(
      "Avery did the soldering for every stop.",
    );
  });

  it("makes 'Not me' permanent for that entry until undone", () => {
    const dismissed = view([
      decision("excel", { dismissedEntryIds: ["excel"] }),
    ]);
    expect(dismissed.suggested.map((skill) => skill.skill)).not.toContain(
      "excel",
    );
    expect(dismissed.dismissed).toEqual([
      {
        skill: "excel",
        label: "Excel",
        entryId: "excel",
        line: "Exported readings to Excel for Dana",
      },
    ]);
    expect(
      view([decision("excel", { dismissedEntryIds: [] })]).suggested.map(
        (s) => s.skill,
      ),
    ).toContain("excel");
  });

  it("stops showing a confirmed skill whose lines are gone", () => {
    const result = resolveOwnSkills({
      evidence: [],
      decisions: [
        decision("soldering", {
          confirmedAt: NOW,
          audiences: [{ kind: "profile" }],
        }),
      ],
      vouches: [],
      entriesRead: 0,
      projectsRead: 0,
    });
    expect(result.shown).toEqual([]);
    expect(result.unsupported).toEqual([
      { skill: "soldering", label: "Soldering" },
    ]);
  });

  it("never resolves a Credential, even from a stored decision", () => {
    const result = view([decision("cdl", { confirmedAt: NOW })]);
    expect(JSON.stringify(result)).not.toContain('"cdl"');
  });
});

describe("shownSkillsForReader", () => {
  const visible = new Set(["air"]);
  const shown = view(
    [
      decision("soldering", {
        confirmedAt: NOW,
        audiences: [{ kind: "profile" }],
      }),
      decision("sql", { confirmedAt: NOW, audiences: [{ kind: "profile" }] }),
      decision("excel", { confirmedAt: NOW }),
    ],
    [{ ...vouch, visible: false }],
  ).shown;

  it("shows the Builder everything they confirmed", () => {
    expect(shownSkillsForReader(shown, { kind: "self" })).toHaveLength(3);
  });

  it("shows another reader only chosen skills with lines that reader can see", () => {
    const publicView = shownSkillsForReader(shown, {
      kind: "public",
      visibleProjectIds: visible,
    });
    // sql is shared but its only line is in a private entry; excel is only-me.
    expect(publicView.map((skill) => skill.skill)).toEqual(["soldering"]);
    expect(publicView[0]).toMatchObject({
      audiences: [],
      vouches: [],
      strength: "shown",
    });
  });

  it("rechecks the Project's visibility on every read", () => {
    expect(
      shownSkillsForReader(shown, {
        kind: "public",
        visibleProjectIds: new Set(),
      }),
    ).toEqual([]);
  });

  it("does not let one audience stand in for another", () => {
    expect(
      shownSkillsForReader(shown, {
        kind: "public",
        community: true,
        visibleProjectIds: visible,
      }),
    ).toHaveLength(1);
  });
});

it("keeps a witness's hidden Project out of the public skill", () => {
  const own = view(
    [
      decision("soldering", {
        confirmedAt: NOW,
        audiences: [{ kind: "profile" }],
      }),
    ],
    [{ ...vouch, projectId: "private" }],
  );
  expect(own.shown[0]?.strength).toBe("shown");
  expect(
    shownSkillsForReader(own.shown, {
      kind: "public",
      visibleProjectIds: new Set(["air"]),
    })[0]?.vouches,
  ).toEqual([]);
});

it("never shows a line from members-only Project work to a public reader", () => {
  const [line] = extractSkillEvidence([
    entry({
      id: "members-only",
      title: "Soldered the sensor onto the board",
      visibility: "project",
      projectId: "air",
    }),
  ]);
  expect(line?.entryVisibility).toBe("project");
  expect(
    line &&
      evidenceVisibleTo(line, {
        kind: "public",
        visibleProjectIds: new Set(["air"]),
        community: true,
      }),
  ).toBe(false);
  expect(line && evidenceVisibleTo(line, { kind: "self" })).toBe(true);
});

import { describe, expect, it } from "vitest";

import { entryCouldShowSkill, extractSkillEvidence, linesOf } from "../extract";

import { entry } from "./fixtures";

const skillsOf = (lines: ReturnType<typeof extractSkillEvidence>) =>
  lines.map((line) => line.skill);

describe("extractSkillEvidence", () => {
  it("keeps the exact line that shows the Builder doing the work", () => {
    const text = "Long night. Soldered the PMS5003 sensor onto an ESP32 board.";
    const found = extractSkillEvidence([
      entry({
        id: "e1",
        title: "Sensor night",
        annotation: text,
        projectId: "air",
      }),
    ]);
    expect(found).toHaveLength(1);
    const [line] = found;
    expect(line).toMatchObject({
      skill: "soldering",
      entryId: "e1",
      projectId: "air",
      field: "annotation",
      line: "Soldered the PMS5003 sensor onto an ESP32 board.",
      support: "work-line",
      entryVisibility: "private",
    });
    expect(text.slice(line!.start, line!.start + line!.line.length)).toBe(
      line!.line,
    );
  });

  it("does not count a mention, a wish or a question as showing the skill", () => {
    const found = extractSkillEvidence([
      entry({ title: "Python code is in the repo" }),
      entry({ title: "Want to learn SQL this winter" }),
      entry({ title: "Need someone who knows Docker" }),
      entry({ title: "Does anyone use Figma?" }),
      entry({ title: "Dana sent the Excel file" }),
      entry({ title: "Didn't get to the welding" }),
    ]);
    expect(found).toEqual([]);
  });

  it("never suggests a Credential, even from a line about doing the work", () => {
    const found = extractSkillEvidence([
      entry({ title: "Drove the CDL route and did CPR training" }),
    ]);
    expect(skillsOf(found)).toEqual([]);
  });

  it("treats commit messages as actions and skips the intent in narrative.next", () => {
    const found = extractSkillEvidence([
      entry({
        title: "Add Docker compose for the API",
        source: "github_commit",
      }),
      entry({
        title: "Week 3",
        narrative: {
          shipped: "Wrote the SQL that groups readings by stop.",
          learned: "",
          next: "Write the Python logger.",
        },
      }),
    ]);
    expect(skillsOf(found).sort()).toEqual(["docker", "sql"]);
  });

  it("lets a Project's listed skill support a plain line in that Project only", () => {
    const project = { id: "air", title: "Air sensor", primarySkills: ["CNC"] };
    const plain = "CNC enclosure from 6 mm HDPE";
    const found = extractSkillEvidence(
      [
        entry({ id: "in", title: plain, projectId: "air" }),
        entry({ id: "out", title: plain }),
      ],
      [project],
    );
    expect(
      found.map((line) => [line.entryId, line.skill, line.support]),
    ).toEqual([["in", "cnc", "project-listed"]]);
  });

  it("is idempotent: same entries, same lines, any order", () => {
    const entries = [
      entry({ id: "b", title: "Built the dashboard in React and Tableau" }),
      entry({ id: "a", title: "Cleaned the sign-in sheet in Excel" }),
    ];
    expect(extractSkillEvidence(entries)).toEqual(
      extractSkillEvidence([...entries].reverse()),
    );
    expect(skillsOf(extractSkillEvidence(entries))).toEqual([
      "excel",
      "react",
      "tableau",
    ]);
  });
});

describe("linesOf", () => {
  it("splits sentences and list items into exact slices", () => {
    const text = "- Wired the board.\n- Tested it. Then went home";
    expect(linesOf(text).map((line) => line.text)).toEqual([
      "Wired the board.",
      "Tested it.",
      "Then went home",
    ]);
    for (const line of linesOf(text)) {
      expect(text.slice(line.start, line.start + line.text.length)).toBe(
        line.text,
      );
    }
  });
});

describe("entryCouldShowSkill", () => {
  it("is false for a log line that names no Skill, so the ledger is not recomputed", () => {
    expect(
      entryCouldShowSkill(
        entry({ title: "feat(workspace): projects take the whole pane" }),
      ),
    ).toBe(false);
  });

  it("is true for a line that shows the work", () => {
    expect(
      entryCouldShowSkill(
        entry({ title: "Soldered the PMS5003 sensor onto an ESP32 board" }),
      ),
    ).toBe(true);
  });

  it("is true for a mention that a Project's listed skills would support", () => {
    const mention = entry({ title: "Python notebook", projectId: "air" });
    expect(
      extractSkillEvidence(
        [mention],
        [{ id: "air", title: "Air", primarySkills: ["Python"] }],
      ),
    ).not.toHaveLength(0);
    expect(entryCouldShowSkill(mention)).toBe(true);
    expect(entryCouldShowSkill({ ...mention, projectId: undefined })).toBe(
      false,
    );
  });
});

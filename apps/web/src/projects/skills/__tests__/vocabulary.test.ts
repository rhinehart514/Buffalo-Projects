import { describe, expect, it } from "vitest";

import { JOB_SKILL_VOCABULARY } from "@/jobs/skills";

import {
  CREDENTIAL_TAGS,
  isCredential,
  SKILL_TAGS,
  skillLabel,
  skillTagSchema,
  workPattern,
} from "../vocabulary";

describe("skill vocabulary", () => {
  it("is the shared job vocabulary, tag for tag", () => {
    expect(SKILL_TAGS).toEqual(JOB_SKILL_VOCABULARY.map((term) => term.tag));
    expect(new Set(SKILL_TAGS).size).toBe(SKILL_TAGS.length);
  });

  it("derives every Credential from a real vocabulary tag", () => {
    for (const tag of CREDENTIAL_TAGS) {
      expect(SKILL_TAGS).toContain(tag);
    }
    for (const tag of [
      "rn license",
      "cdl",
      "cpr",
      "drivers license",
      "forklift",
      "servsafe",
    ]) {
      expect(isCredential(tag)).toBe(true);
    }
    for (const tag of ["soldering", "sql", "python", "cnc", "excel"]) {
      expect(isCredential(tag)).toBe(false);
    }
  });

  it("accepts only vocabulary tags, case-insensitively", () => {
    expect(skillTagSchema.parse(" SQL ")).toBe("sql");
    expect(skillTagSchema.safeParse("laser cutting").success).toBe(false);
  });

  it("reads verb forms of gerund tags from work, on top of the shared pattern", () => {
    expect(workPattern("soldering")?.test("Soldered the board")).toBe(true);
    expect(workPattern("soldering")?.test("soldering iron")).toBe(true);
    expect(workPattern("welding")?.test("Welded the frame")).toBe(true);
    expect(workPattern("welding")?.test("Wellness day")).toBe(false);
    expect(workPattern("sql")?.source).toBe(
      JOB_SKILL_VOCABULARY.find((t) => t.tag === "sql")?.pattern.source,
    );
  });

  it("labels tags the way people write them", () => {
    expect(skillLabel("sql")).toBe("SQL");
    expect(skillLabel("soldering")).toBe("Soldering");
    expect(skillLabel("rn license")).toBe("RN license");
    expect(skillLabel("node.js")).toBe("Node.js");
  });
});

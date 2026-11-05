import "@/jobs/collectors/testRobots";

import { describe, expect, it } from "vitest";

import { postingSkillGroups, skillSentence } from "../postingSkills";

describe("skillSentence", () => {
  it("keeps only the quoted line that names the skill", () => {
    expect(
      skillSentence({
        value: "spanish",
        quote:
          "*   Adapt quickly to shifting priorities.\n*   Fluent **Spanish** a plus.",
      }),
    ).toBe("Fluent Spanish a plus.");
  });

  it("keeps the whole quote when no single line names the skill", () => {
    expect(
      skillSentence({
        value: "power bi",
        quote: "- Build dashboards in Power\n  BI and Excel.",
      }),
    ).toBe("Build dashboards in Power BI and Excel.");
  });
});

describe("postingSkillGroups", () => {
  it("groups by the strongest ask and shares a passage between skills", () => {
    const shared =
      "*   Understanding of systems, CRMs, Google Workspace and Microsoft Office.";
    expect(
      postingSkillGroups([
        {
          value: "salesforce",
          requirement: "mentioned",
          quote: "Use Salesforce daily.",
        },
        { value: "google workspace", requirement: "required", quote: shared },
        { value: "microsoft office", requirement: "required", quote: shared },
        { value: "sql", requirement: "mentioned", quote: "Some SQL." },
        { value: "sql", requirement: "preferred", quote: "SQL a plus." },
      ]),
    ).toEqual([
      {
        requirement: "required",
        quotes: [
          {
            quote:
              "Understanding of systems, CRMs, Google Workspace and Microsoft Office.",
            labels: ["Google Workspace", "Microsoft Office"],
          },
        ],
      },
      {
        requirement: "preferred",
        quotes: [{ quote: "SQL a plus.", labels: ["SQL"] }],
      },
      {
        requirement: "mentioned",
        quotes: [{ quote: "Use Salesforce daily.", labels: ["Salesforce"] }],
      },
    ]);
  });

  it("returns nothing for a posting without skills", () => {
    expect(postingSkillGroups([])).toEqual([]);
  });
});

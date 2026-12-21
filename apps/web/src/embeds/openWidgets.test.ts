import { describe, expect, it } from "vitest";

import {
  renderFundingWidget,
  renderJobsWidget,
  widgetRows,
  widgetVia,
} from "./openWidgets";

import type { FundingProgram } from "@/funding/contracts";
import { undatedOpenRoles } from "@/organizations/openRolesRead";

const PROGRAM: FundingProgram = {
  id: "winter-pitch",
  name: "Winter <Pitch> Night",
  organizer: { name: "Fixture & Fund", url: "https://fixture.example/" },
  kind: "competition",
  summary: "A fixture.",
  sourceUrl: "https://fixture.example/program",
  applyUrl: null,
  status: "deadline",
  deadline: "2026-12-20",
  opensAt: null,
  facts: [
    { field: "award", text: "Up to $5,000.", quote: "awards of up to $5,000" },
  ],
  rules: [],
  checkedAt: "2026-12-15",
};

describe("open widgets", () => {
  it("escapes source text and marks a deadline inside two weeks", () => {
    const html = renderFundingWidget({
      today: "2026-12-15",
      via: "embed",
      rows: 8,
      programs: [PROGRAM],
    });
    expect(html).toContain("Winter &lt;Pitch&gt; Night");
    expect(html).toContain("Fixture &amp; Fund");
    expect(html).toContain('class="when soon">Apply by Dec 20, 2026');
    expect(html).toContain(
      "https://buffaloprojects.com/funding/winter-pitch?via=embed",
    );
  });

  it("lists one organization's jobs with only the pay it stated", () => {
    const openRoles = undatedOpenRoles({
      organization: { slug: "tapecon", displayName: "Tapecon" },
      jobs: ["Press <Operator>", "Packer"].map((title, index) => ({
        recordType: "jobs.opening",
        recordId: `job-${index}`,
        title,
        href: `/jobs/job-${index}`,
        locationLabel: "Buffalo, NY",
        sourceId: "s",
        sourceUrl: null,
        observedAt: "2026-12-21T00:00:00.000Z",
      })),
    });
    const [operator, packer] = openRoles.roles;
    const html = renderJobsWidget({
      via: "tapecon",
      rows: 8,
      openRoles: {
        ...openRoles,
        roles: [
          { ...operator!, pay: "$22 an hour", days: 3 },
          { ...packer!, days: 0 },
        ],
      },
    });
    expect(html).toContain("Jobs at Tapecon");
    expect(html).toContain("2 open");
    expect(html).toContain("Press &lt;Operator&gt;");
    expect(html).toContain("$22 an hour");
    expect(html).toContain("Up 3 days");
    expect(html).toContain("New today");
    expect(html).toContain("/jobs/job-0?via=tapecon");
    expect(html).toContain("/organizations/tapecon?via=tapecon");
    expect(html).not.toContain("null");
  });

  it("clamps rows and keeps only slug-shaped via values", () => {
    const url = (query: string) =>
      new URL(`https://x.test/embed/funding${query}`);
    expect(widgetRows(url("?rows=500"))).toBe(30);
    expect(widgetRows(url("?rows=-1"))).toBe(8);
    expect(widgetVia(url("?via=wny-library"))).toBe("wny-library");
    expect(widgetVia(url("?via=javascript:alert(1)"))).toBe("embed");
  });
});

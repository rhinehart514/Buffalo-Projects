import { describe, expect, it } from "vitest";

import { renderFundingWidget, widgetRows, widgetVia } from "./openWidgets";

import type { FundingProgram } from "@/funding/contracts";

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

  it("clamps rows and keeps only slug-shaped via values", () => {
    const url = (query: string) =>
      new URL(`https://x.test/embed/funding${query}`);
    expect(widgetRows(url("?rows=500"))).toBe(30);
    expect(widgetRows(url("?rows=-1"))).toBe(8);
    expect(widgetVia(url("?via=wny-library"))).toBe("wny-library");
    expect(widgetVia(url("?via=javascript:alert(1)"))).toBe("embed");
  });
});

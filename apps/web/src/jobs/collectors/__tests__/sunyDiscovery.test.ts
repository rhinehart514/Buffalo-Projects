import "@/jobs/collectors/testRobots";

import { parseSunyDiscovery } from "../sunyDiscovery";

const row = (
  title = "Engineer",
  url = "https://campus.example/postings/1",
  region = "Western New York",
  end = "Open until filled",
) =>
  `<a href="${url}"><div class="jobListing"><div class="jobTitle">${title}</div><div class="jobCatagory">Region: ${region}</div><div class="campusLogo">Buffalo University</div><div class="jobEndDate">${end}</div></div></a>`;
const page = (rows: string, count = 1) =>
  `<h2># of Positions Available: ${count}</h2>${rows}`;
const wny = (candidate: { region: string }) =>
  candidate.region === "Western New York";

describe("SUNY directory discovery", () => {
  it("preserves campus and directory region without inventing a worksite or live status", () => {
    const result = parseSunyDiscovery(page(row()), wny);
    expect(result.completeDirectory).toBe(true);
    expect(result.candidates[0]).toEqual({
      applicationUrl: "https://campus.example/postings/1",
      title: "Engineer",
      campus: "Buffalo University",
      region: "Western New York",
      endDateText: "Open until filled",
      deadline: null,
      kind: "posting-link",
      poolOrVolunteer: false,
    });
  });
  it("preserves source HTTP evidence without fetching or silently upgrading it", () => {
    expect(
      parseSunyDiscovery(
        page(row("Nurse", "http://campus.example/postings/9")),
        wny,
      ).candidates[0]?.applicationUrl,
    ).toBe("http://campus.example/postings/9");
    expect(
      parseSunyDiscovery(page(row("Nurse", "http://127.0.0.1/postings/9")), wny)
        .candidates,
    ).toHaveLength(0);
  });
  it("can select any region and retains exact valid deadlines", () => {
    const result = parseSunyDiscovery(
      page(row("Nurse", undefined, "Capital", "End Date: 11/25/26")),
      (c) => c.region === "Capital",
    );
    expect(result.candidates[0]?.deadline).toBe("2026-11-25");
    expect(
      parseSunyDiscovery(page(row("Nurse", undefined, "Capital")), wny)
        .candidates,
    ).toHaveLength(0);
  });
  it("marks generic campus links and pools instead of calling them vacancies", () => {
    expect(
      parseSunyDiscovery(
        page(row("Faculty positions available on campus web site")),
        wny,
      ).candidates[0]?.kind,
    ).toBe("campus-directory");
    expect(
      parseSunyDiscovery(page(row("Adjunct Lecturer Pool")), wny).candidates[0]
        ?.poolOrVolunteer,
    ).toBe(true);
  });
  it("does not certify partial pages, malformed rows or invalid calendar dates", () => {
    expect(parseSunyDiscovery(page(row(), 2), wny).completeDirectory).toBe(
      false,
    );
    expect(
      parseSunyDiscovery(
        page(row("Nurse", undefined, undefined, "End Date: 2/30/27")),
        wny,
      ).candidates,
    ).toHaveLength(0);
    expect(
      parseSunyDiscovery(page(row("", "javascript:alert(1)")), wny)
        .completeDirectory,
    ).toBe(false);
  });
  it("distinguishes empty complete inventory from HTML errors", () => {
    expect(parseSunyDiscovery(page("", 0), wny).completeDirectory).toBe(true);
    expect(
      parseSunyDiscovery("<h1>Unavailable</h1>", wny).completeDirectory,
    ).toBe(false);
  });
  it("collapses exact repeated links and exposes conflicting metadata", () => {
    expect(
      parseSunyDiscovery(page(row() + row(), 2), wny).candidates,
    ).toHaveLength(1);
    const result = parseSunyDiscovery(
      page(row() + row("Different title"), 2),
      wny,
    );
    expect(result.completeDirectory).toBe(false);
    expect(result.issues.join(" ")).toContain("Conflicting rows");
  });
});

describe("SUNY guarded transport", () => {
  it("fetches only the fixed directory and never follows its application links", async () => {
    const { collectSunyDiscovery, SUNY_DISCOVERY_URL } =
      await import("../sunyDiscovery");
    const requested: string[] = [];
    const result = await collectSunyDiscovery(wny, {
      fetcher: async (url) => {
        requested.push(url);
        return {
          ok: true,
          status: 200,
          headers: {
            get: (name: string) =>
              name.toLowerCase() === "content-length"
                ? String(new TextEncoder().encode(page(row())).byteLength)
                : null,
          },
          text: async () => page(row()),
        };
      },
      robots: { check: async () => ({ allowed: true, rule: null }) },
    });
    expect(requested).toEqual([SUNY_DISCOVERY_URL]);
    expect(result.candidates).toHaveLength(1);
  });
});

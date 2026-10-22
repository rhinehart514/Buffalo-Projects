import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";

import { GET, OPTIONS, POST } from "./route";

interface Match {
  opportunity: { track: string; basis: string; evidence: string };
  score: number;
  why: {
    skills: { skill: string; postingQuote: string }[];
    field: string | null;
  };
  missing: { skill: string }[];
  job: { title: string; applicationUrl: string };
}

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt));
});
afterAll(() => {
  vi.useRealTimers();
});

function post(json: string) {
  return POST(
    new Request("https://buffaloprojects.com/api/internships/match", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: json,
    }),
  );
}

describe("POST /api/internships/match", () => {
  it("ranks openings for the profile, says why, and never lets the response be cached", async () => {
    const skills = ["python", "excel", "sql"];
    const response = await post(
      JSON.stringify({ year: "junior", skills, fields: ["technology"] }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(body.tracks).toEqual(["internship"]);
    expect(body.guidance.profileStored).toBe(false);
    expect(body.coverage.returnedCount).toBe(body.matches.length);

    const matches = body.matches as Match[];
    const scores = matches.map((match) => match.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    for (const match of matches) {
      expect(match.opportunity.track).toBe("internship");
      expect(match.job.applicationUrl).toMatch(/^https?:\/\//u);
      for (const reason of match.why.skills) {
        expect(skills).toContain(reason.skill);
        expect(reason.postingQuote.length).toBeGreaterThan(0);
      }
      for (const gap of match.missing) {
        expect(skills).not.toContain(gap.skill);
      }
      expect([null, "technology"]).toContain(match.why.field);
    }
  });

  it("adds early career for a recent graduate", async () => {
    const body = await (
      await post(JSON.stringify({ year: "recent-grad", limit: 50 }))
    ).json();
    expect(body.tracks).toEqual(["early-career", "internship"]);
    expect(body.coverage.consideredCount).toBeGreaterThanOrEqual(
      body.matches.length,
    );
  });

  it("refuses anything that could identify a student", async () => {
    for (const profile of [
      { year: "junior", name: "Private Person" },
      { year: "junior", email: "student@example.edu" },
      { year: "junior", resume: "text" },
      { year: "junior", skills: ["Private Person"] },
    ]) {
      const response = await post(JSON.stringify(profile));
      expect(response.status).toBe(400);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(await response.text()).not.toContain("Private Person");
    }
  });

  it("rejects bodies that are not a profile", async () => {
    expect((await post("not json")).status).toBe(400);
    expect((await post(JSON.stringify({ skills: ["python"] }))).status).toBe(
      400,
    );
    expect(
      (await post(JSON.stringify({ year: "junior", pad: "x".repeat(9000) })))
        .status,
    ).toBe(413);
  });
});

describe("GET and OPTIONS /api/internships/match", () => {
  it("lists the options a picker can offer", async () => {
    const body = await GET().json();
    expect(body.method).toBe("POST");
    expect(body.profile.years).toContain("senior");
    expect(body.profile.skills).toContainEqual({
      tag: "python",
      label: "Python",
    });
  });

  it("answers a browser preflight", () => {
    const response = OPTIONS();
    expect(response.status).toBe(204);
    expect(response.headers.get("Access-Control-Allow-Methods")).toContain(
      "POST",
    );
  });
});

import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";
import type { NormalizedLocation } from "../../schema";
import { classifyJob, type ShownJob } from "../classify";
import { readSource } from "../sourceRead";

const URL_ON_PAGE =
  "https://www.example.org/join-our-team/?opening=housing-specialist";
const PAGE = `<html><head><title>Join our team</title></head><body>
<h3>Community Manager</h3><p>GRADE: 4 ($47-57K Annually) Full time, 35 hours a week.</p>
<h3>Housing Specialist</h3><p>GRADE: 3 ($39-48K annually) Full time, 35 hours a week.</p>
<p>${"The successful candidate assists families in the rental program. ".repeat(12)}</p>
</body></html>`;

const NOWHERE: NormalizedLocation = {
  original: null,
  display: null,
  address: null,
  city: null,
  region: null,
  postalCode: null,
  country: "US",
  workMode: "unknown",
  latitude: null,
  longitude: null,
};

const options: CollectorFetchOptions = {
  retries: 0,
  fetcher: async (url) => {
    const response = new Response(PAGE, { status: 200 });
    return {
      ok: true,
      status: 200,
      url,
      headers: response.headers,
      body: response.body,
      text: () => response.text(),
    };
  },
};

async function errorsFor(payText: string | null) {
  const shown: ShownJob = {
    jobId: "example:housing-specialist",
    sourceId: "example",
    employer: "Example Housing",
    title: "Housing Specialist",
    url: URL_ON_PAGE,
    location: NOWHERE,
    employmentType: "full_time",
    postedAt: null,
    pay: null,
    payText,
    hasDescription: true,
  };
  const source = await readSource(
    { url: URL_ON_PAGE, applicationUrl: URL_ON_PAGE },
    options,
  );
  return classifyJob(shown, source, "2026-12-25");
}

describe("a page that lists several jobs", () => {
  it("does not count another job's pay against this one", async () => {
    const result = await errorsFor("GRADE: 3 ($39-48K annually)");
    expect(JSON.stringify(result)).not.toContain("pay-");
    expect(JSON.stringify(await errorsFor(null))).not.toContain("pay-");
  });

  it("still catches an amount the page never states", async () => {
    expect(JSON.stringify(await errorsFor("$62,000 a year"))).toContain(
      "pay-wrong",
    );
  });
});

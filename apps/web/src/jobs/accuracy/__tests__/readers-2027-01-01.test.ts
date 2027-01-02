import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

/**
 * The 2027-01-01 audit read 66 of 312 jobs as wrong, and most of those were
 * the audit's own mistakes. Each case here is one of them, cut down to the
 * part of the page that misled it.
 */

import type { NormalizedLocation } from "../../schema";
import { classifyJob, type ShownJob } from "../classify";
import { readSource } from "../sourceRead";

import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";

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

function page(url: string, body: string): CollectorFetchOptions {
  return {
    retries: 0,
    fetcher: async (asked) => {
      const response = new Response(body, {
        status: asked === url ? 200 : 404,
      });
      return {
        ok: response.ok,
        status: response.status,
        url: asked,
        headers: response.headers,
        body: response.body,
        text: () => response.text(),
      };
    },
  };
}

async function audit(url: string, html: string, job: Partial<ShownJob>) {
  const observation = await readSource(
    { url, applicationUrl: url },
    page(url, html),
  );
  return classifyJob(
    {
      jobId: "job",
      sourceId: "source",
      employer: null,
      title: null,
      url,
      location: NOWHERE,
      employmentType: "unknown",
      postedAt: null,
      pay: null,
      payText: null,
      hasDescription: true,
      ...job,
    },
    observation,
    "2027-01-01",
  );
}

function errorTypes(result: Awaited<ReturnType<typeof audit>>) {
  return result.verdict === "error"
    ? result.errors.map((error) => error.type)
    : result.verdict;
}

const FILLER = "You will help customers and keep the store in order. ".repeat(
  30,
);

function jsonLdScript(
  posting: Readonly<Record<string, string | string[]>>,
): string {
  return `<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "JobPosting",
    ...posting,
  })}</script>`;
}

describe("Phenom pages", () => {
  const url = "https://jobs.advanceautoparts.com/us/en/job/R-0500873";
  const ddo = {
    jobDetail: {
      status: 200,
      hits: 1,
      data: {
        job: {
          jobId: "R-0500873",
          title: "Salesperson",
          description: `<p>${FILLER}</p><p>The typical pay range for this role is:</p><p>$18.00 - $27.00</p>`,
          type: null,
          postedDate: "2026-05-20T00:00:00.000+0000",
        },
      },
    },
  };
  const html = `<html><body>${jsonLdScript({
    title: "Salesperson",
    datePosted: "2026-12-31",
    employmentType: ["FULL_TIME"],
    description: "Drive and sell.",
  })}<script>phApp.ddo = ${JSON.stringify(ddo)};</script><p>${FILLER}</p></body></html>`;
  const shown = {
    title: "Salesperson",
    pay: { min: 18, max: 27, period: "hour", currency: "USD" },
    payText: "$18–$27 an hour",
  } satisfies Partial<ShownJob>;

  it("go by the date and type a visitor sees, not the JSON-LD's", async () => {
    const result = await audit(url, html, { ...shown, postedAt: "2026-05-20" });
    expect(errorTypes(result)).toBe("exact");
  });

  it("still catch a date that is not the page's", async () => {
    const result = await audit(url, html, { ...shown, postedAt: "2026-12-31" });
    expect(errorTypes(result)).toEqual(["posted-date"]);
  });
});

describe("pay the page has without saying it is pay", () => {
  const url = "https://jobs.chipotle.com/job/buffalo/kitchen-leader/282/1";
  const html = `<html><body><p>${FILLER}</p><p>$17.65–$19.64</p><p>${FILLER}</p></body></html>`;
  const shown = (min: number, max: number) =>
    audit(url, html, {
      pay: { min, max, period: "hour", currency: "USD" },
      payText: `$${min}–$${max} an hour`,
    });

  it("is not checked when it is the pay we show", async () => {
    const result = await shown(17.65, 19.64);
    expect(errorTypes(result)).toBe("exact");
    expect(
      result.verdict === "unverifiable" ? [] : result.checked,
    ).not.toContain("pay");
  });

  it("is wrong when we show another amount", async () => {
    expect(errorTypes(await shown(21, 25))).toEqual(["pay-wrong"]);
  });
});

it("doesn't ask us to show earnings that include commission", async () => {
  const result = await audit(
    "https://www.att.jobs/job/tonawanda/retail/117/1",
    `<html><body><p>${FILLER}</p><p>Our Consultants earn between $47,000 to $75,000, including hourly rate and commission if all sales goals are met.</p></body></html>`,
    {},
  );
  expect(errorTypes(result)).toBe("exact");
});

it("calls a PDF served without .pdf unreadable, not a missing description", async () => {
  const result = await audit(
    "https://niagara-portal.mycivilservice.com/default/show_accountment/50335",
    `%PDF-1.7\n${"stream ".repeat(400)}`,
    { hasDescription: false },
  );
  expect(result).toMatchObject({ verdict: "unverifiable", reason: "document" });
});

it("doesn't read Eightfold's FULL_TIME on every posting as the employer's", async () => {
  const result = await audit(
    "https://apply.starbucks.com/careers/job/481082792260",
    `<html><body>${jsonLdScript({
      title: "barista",
      employmentType: "FULL_TIME",
      description: FILLER,
    })}<p>${FILLER}</p></body></html>`,
    { title: "barista" },
  );
  expect(errorTypes(result)).toBe("exact");
});

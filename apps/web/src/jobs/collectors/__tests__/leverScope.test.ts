import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { collectLeverJobsResult } from "../lever";
import { allowAllRobots } from "@/lib/http/robots";

describe("Lever scoped inventories", () => {
  it("preserves exact repeated location filters through pagination", async () => {
    const urls: string[] = [];
    const result = await collectLeverJobsResult(
      {
        companySlug: "example",
        locationFilters: ["Buffalo NY", "Niagara Falls, NY"],
        pageSize: 1,
        maxPages: 2,
      },
      {
        robots: allowAllRobots,
        fetcher: async (url) => {
          urls.push(url);
          const body = JSON.stringify(
            url.includes("skip=1")
              ? []
              : [
                  {
                    id: "1",
                    text: "Engineer",
                    hostedUrl: "https://jobs.lever.co/example/1",
                    categories: { location: "Buffalo NY" },
                  },
                ],
          );
          return {
            ok: true,
            status: 200,
            headers: {
              get: (name) =>
                name === "content-length" ? String(body.length) : null,
            },
            text: async () => body,
          };
        },
      },
    );
    expect(result.status).toBe("complete");
    expect(urls).toHaveLength(2);
    for (const url of urls) {
      expect(new URL(url).searchParams.getAll("location")).toEqual([
        "Buffalo NY",
        "Niagara Falls, NY",
      ]);
    }
  });
  it("reports a capped full page as incomplete instead of closing unseen jobs", async () => {
    const result = await collectLeverJobsResult(
      { companySlug: "example", pageSize: 1, maxPages: 1 },
      {
        robots: allowAllRobots,
        fetcher: async () => {
          const body = JSON.stringify([
            {
              id: "1",
              text: "Engineer",
              hostedUrl: "https://jobs.lever.co/example/1",
            },
          ]);
          return {
            ok: true,
            status: 200,
            headers: {
              get: (name) =>
                name === "content-length" ? String(body.length) : null,
            },
            text: async () => body,
          };
        },
      },
    );
    expect(result.truncated).toBe(true);
    expect(result.status).toBe("partial");
  });
});

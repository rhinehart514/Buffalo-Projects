import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { linkedPosting } from "../linkedDescription";
import type { CollectorFetcher } from "@/lib/http/collectionTypes";

const linkedPostingDescription = async (
  ...args: Parameters<typeof linkedPosting>
) => (await linkedPosting(...args))?.description ?? null;

function textResponse(body: string) {
  return {
    ok: true,
    status: 200,
    headers: {
      get: (name: string) =>
        name.toLowerCase() === "content-length"
          ? String(new TextEncoder().encode(body).byteLength)
          : null,
    },
    text: async () => body,
  };
}

function serving(pages: Record<string, string>) {
  const calls: string[] = [];
  const fetcher: CollectorFetcher = async (url) => {
    calls.push(url);
    const body = pages[url];
    if (body === undefined) {
      throw new Error(`unexpected fetch ${url}`);
    }
    return textResponse(body);
  };
  return { calls, fetcher };
}

describe("linkedPosting description", () => {
  it("reads a Greenhouse posting through the public board API", async () => {
    const api =
      "https://boards-api.greenhouse.io/v1/boards/acme/jobs/123?content=true";
    const { calls, fetcher } = serving({
      [api]: JSON.stringify({ content: "&lt;p&gt;Build things.&lt;/p&gt;" }),
    });
    await expect(
      linkedPostingDescription(
        "https://job-boards.greenhouse.io/acme/jobs/123?gh_src=43north",
        { fetcher },
      ),
    ).resolves.toBe("&lt;p&gt;Build things.&lt;/p&gt;");
    expect(calls).toEqual([api]);
  });

  it("reads JobPosting JSON-LD from Ashby and Lever pages", async () => {
    const link = "https://jobs.ashbyhq.com/acme/abc";
    const { fetcher } = serving({
      [link]: `<script type="application/ld+json">${JSON.stringify({
        "@context": "https://schema.org",
        "@type": "JobPosting",
        description: "<p>Ship it.</p>",
      })}</script>`,
    });
    await expect(linkedPostingDescription(link, { fetcher })).resolves.toBe(
      "<p>Ship it.</p>",
    );
  });

  it("joins the three parts of a Dayforce posting", async () => {
    const link =
      "https://jobs.dayforcehcm.com/en-US/acv/CANDIDATEPORTAL/jobs/1";
    const { fetcher } = serving({
      [link]: `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(
        {
          props: {
            pageProps: {
              jobData: {
                jobPostingContent: {
                  jobDescriptionHeader: "<p>About ACV</p>",
                  jobDescription: "<p>The role</p>",
                  jobDescriptionFooter: "<p>Benefits</p>",
                },
              },
            },
          },
        },
      )}</script>`,
    });
    await expect(linkedPostingDescription(link, { fetcher })).resolves.toBe(
      "<p>About ACV</p>\n<p>The role</p>\n<p>Benefits</p>",
    );
  });

  it("reads JobPosting JSON-LD from an employer's own site", async () => {
    // peeva.co/jobs/software-development-intern-2/ (43North), 2026-10-16.
    const link = "https://peeva.co/jobs/software-development-intern-2/";
    const { fetcher } = serving({
      [link]: `<script type="application/ld+json">{"@context":"http:\\/\\/schema.org\\/","@type":"JobPosting","title":"Software Development Intern","description":"<h2 class=\\"wp-block-heading\\"><strong>Requirements<\\/strong><\\/h2>\\n<ul><li>Good communication skills.<\\/li><\\/ul>"}</script>`,
    });
    await expect(linkedPostingDescription(link, { fetcher })).resolves.toBe(
      '<h2 class="wp-block-heading"><strong>Requirements</strong></h2>\n<ul><li>Good communication skills.</li></ul>',
    );
  });

  it("returns null for a page without a JobPosting", async () => {
    const link = "https://careers.example.com/jobs/1";
    const { fetcher } = serving({ [link]: "<p>Apply by email.</p>" });
    await expect(
      linkedPostingDescription(link, { fetcher }),
    ).resolves.toBeNull();
  });
});

import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";
import { z } from "zod";

import { collectCareersPageJobsResult } from "../careersPage";

import type {
  CollectorFetcher,
  CollectorResponse,
} from "@/lib/http/collectionTypes";
import type { JevRunner } from "@/services/jev";
import { fakeJev } from "@/test/fakeJev";

const PAGE = "https://acme.example.com/careers";

function response(
  body: string,
  status = 200,
  headers: Record<string, string> = {},
): CollectorResponse {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name) =>
        ({
          "content-type": "text/html",
          "content-length": String(Buffer.byteLength(body)),
          ...headers,
        })[name.toLowerCase()] ?? null,
    },
    text: () => Promise.resolve(body),
  };
}

const site =
  (pages: Record<string, CollectorResponse>): CollectorFetcher =>
  (url) =>
    Promise.resolve(pages[url] ?? response("Not found", 404));

const AskedSchema = z.object({
  candidates: z.record(z.string(), z.object({ line: z.string() })),
});

/** Answers "open job" for the listed lines and "not a job" for the rest. */
const jev = (...open: string[]) => jevWith(open, []);

function jevWith(open: string[], closed: string[]) {
  const asked: string[] = [];
  const { run } = fakeJev((request) =>
    Object.fromEntries(
      Object.entries(AskedSchema.parse(request.state).candidates).map(
        ([id, { line }]) => {
          asked.push(line);
          const choice = open.includes(line)
            ? "open_job"
            : closed.includes(line)
              ? "closed"
              : "not_a_job";
          return [
            id,
            {
              type: "choice",
              choice,
              confidence: 1,
              probabilities: {
                open_job: 0,
                standing_pool: 0,
                closed: 0,
                not_a_job: 0,
                [choice]: 1,
              },
            },
          ];
        },
      ),
    ),
  );
  return { run, asked };
}

const html = (body: string) => `<html><head><title>Careers at Acme</title>
<style>p { border: inherit }</style></head><body>
<nav><a href="/">Home</a></nav><main><h1>Careers</h1>
<p>Acme has built precision parts in Western New York for forty years, and we are glad you are here. Our shop in Cheektowaga machines brackets, housings and fittings for rail, aerospace and medical customers.</p>
${body}
</main><footer>© Acme</footer></body></html>`;

function collect(
  pages: Record<string, CollectorResponse>,
  run: JevRunner | null,
) {
  return collectCareersPageJobsResult(
    { pageUrl: PAGE, organization: "Acme" },
    { fetcher: site(pages), judge: { run }, retries: 0 },
  );
}

const LISTING = html(`
<h2>We are hiring for the below positions</h2>
<table><tr>
<td>• <a href="/files/welder.pdf">Pipe Welder</a></td>
<td>• <a href="/jobs/buyer">Buyer</a></td>
</tr></table>
<h3>Counselor I</h3><p>Full-Time (35 hrs)</p><p>From $28.46 - $31.27/hr</p>
<h3>Sales Manager – Texas</h3><p><a href="https://forms.example.org/apply">Apply</a></p>
<h3>Teacher Aide</h3><p><a href="https://forms.example.org/apply">Apply</a></p>
<h3><s>Night Cook</s></h3>
<h3>General Application</h3>
<div class="elementor-hidden-desktop elementor-hidden-tablet elementor-hidden-mobile">
<h3>Hidden Machinist</h3></div>
<h2>We're always looking for experienced:</h2>
<h4>Masons</h4><h4>Laborers</h4>
`);

const DETAIL = html(`<h2>Buyer</h2>
<p>Location: Buffalo, NY 14203</p><p>Pay: $22.00 per hour</p>
<p>You will purchase raw material, keep suppliers on schedule and report to the plant manager.</p>`);

describe("careers-page collector", () => {
  it("publishes only lines Jev picks, each value quoting the page", async () => {
    const titles = [
      "Pipe Welder",
      "Buyer",
      "Counselor I",
      "Sales Manager – Texas",
      "Teacher Aide",
    ];
    const { run, asked } = jev(...titles);
    const result = await collect(
      {
        [PAGE]: response(LISTING),
        "https://acme.example.com/jobs/buyer": response(DETAIL),
      },
      run,
    );

    expect(result.status).toBe("complete");
    // The Texas job is an opening, and not one for this region.
    expect(result.jobs.map((job) => job.title)).toEqual(
      titles.filter((title) => !title.includes("Texas")),
    );
    expect(result.evidence?.outOfScopeCount).toBe(1);
    for (const refused of [
      "Night Cook",
      "General Application",
      "Hidden Machinist",
      "Masons",
      "Laborers",
    ]) {
      expect(asked).not.toContain(refused);
    }
    const [welder, buyer, counselor, aide] = result.jobs;
    expect(welder).toMatchObject({
      externalId: "pipe-welder",
      url: "https://acme.example.com/files/welder.pdf",
      location: null,
    });
    expect(buyer).toMatchObject({
      url: "https://acme.example.com/jobs/buyer",
      pay: "Pay: $22.00 per hour",
      location: "Buffalo, NY 14203",
    });
    expect(buyer?.description).toContain("purchase raw material");
    expect(counselor).toMatchObject({
      pay: "From $28.46 - $31.27/hr",
      employmentType: "full_time",
      url: `${PAGE}?opening=counselor-i`,
    });
    // A shared application form is not either posting's address.
    expect(aide?.url).toBe(`${PAGE}?opening=teacher-aide`);
    expect(new Set(result.jobs.map((job) => job.applicationUrl)).size).toBe(4);
  });

  it("reads a title written twice as one job", async () => {
    const page = html(`<h2>Open positions</h2>
<details><summary>Quality Inspector</summary><h4>Job Title: Quality Inspector</h4>
<p>Pay: $24.00 per hour</p></details>`);
    const result = await collect(
      { [PAGE]: response(page) },
      jev("Quality Inspector").run,
    );
    expect(result.jobs.map((job) => job.externalId)).toEqual([
      "quality-inspector",
    ]);
  });

  it("never gives a job the pay or the closing of the one after it", async () => {
    const page = html(`<h2>Open positions</h2>
<p><b>Line Cook</b></p><p>Evenings and weekends in our kitchen.</p>
<p><b>General Manager</b></p><p>This position has been filled.</p><p>Salary: $65,000 per year</p>`);
    const result = await collect(
      { [PAGE]: response(page) },
      jevWith(["Line Cook"], ["General Manager"]).run,
    );
    expect(result.jobs.map((job) => job.title)).toEqual(["Line Cook"]);
    expect(result.jobs[0]?.pay ?? null).toBeNull();
  });

  it("reads a posting's page under its own title, not a longer one", async () => {
    const result = await collect(
      {
        [PAGE]: response(
          html(
            '<h2>Open positions</h2><h3><a href="/jobs/nurse">Nurse</a></h3>',
          ),
        ),
        "https://acme.example.com/jobs/nurse": response(
          html(`<p><a href="/jobs/np">Nurse Practitioner</a></p><p>Pay: $61.00 per hour</p>
<h2>Nurse</h2><p>Location: Buffalo, NY 14203</p><p>Pay: $34.00 per hour</p>`),
        ),
      },
      jev("Nurse").run,
    );
    expect(result.jobs[0]).toMatchObject({ pay: "Pay: $34.00 per hour" });
  });

  it("reads a list of titles above their descriptions once", async () => {
    const about = "You will care for patients on scene and in flight. ".repeat(4);
    const page = html(`<h2>Open positions</h2>
<ul><li>Flight Nurse</li><li>Dispatcher</li><li>Mechanic</li></ul>
<h3>Flight Nurse (RN)</h3><p>${about}</p><h3>Dispatcher</h3><p>${about}</p>`);
    const result = await collect(
      { [PAGE]: response(page) },
      jev("Flight Nurse", "Flight Nurse (RN)", "Dispatcher", "Mechanic").run,
    );
    expect(result.jobs.map((job) => job.title)).toEqual([
      "Mechanic",
      "Flight Nurse (RN)",
      "Dispatcher",
    ]);
  });

  it("quotes the sentence that states the pay, and a plural place label", async () => {
    const page = html(`<h2>Open positions</h2><h3>Housekeeper</h3>
<p>Clean and stock the guest rooms each day. Starting pay is $18.00 per hour. Weekends are busy.</p>
<p>Locations: Wellsville, NY</p>`);
    const result = await collect(
      { [PAGE]: response(page) },
      jev("Housekeeper").run,
    );
    expect(result.jobs[0]).toMatchObject({
      pay: "Starting pay is $18.00 per hour.",
      location: "Wellsville, NY",
    });
  });

  it("is partial, never empty-complete, when Jev can't answer", async () => {
    const result = await collect({ [PAGE]: response(LISTING) }, null);
    expect(result).toMatchObject({ status: "partial", jobs: [] });
    expect(result.failures[0]?.message).toMatch(/no decision yet/u);
  });

  it("reads a page with no openings as complete and empty", async () => {
    const page = html("<h2>Benefits</h2><ul><li>Paid Holidays</li></ul>");
    await expect(
      collect({ [PAGE]: response(page) }, jev().run),
    ).resolves.toMatchObject({
      status: "complete",
      jobs: [],
    });
  });

  it("fails rather than report no openings when the page is gone", async () => {
    const cases = [
      {},
      {
        [PAGE]: response("", 301, { location: "/" }),
        "https://acme.example.com/": response(
          html("<p>Welcome to our shop.</p>"),
        ),
      },
      {
        [PAGE]: response(
          html('<p><a href="/portal">View current openings</a></p>'),
        ),
      },
      { [PAGE]: response("<html><body><div id='app'></div></body></html>") },
    ];
    for (const pages of cases) {
      const result = await collect(pages, jev().run);
      expect(result.status).toBe("failed");
    }
  });

  it("lets the page's JobPosting data win", async () => {
    const posting = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "JobPosting",
      title: "Line Lead",
      hiringOrganization: { "@type": "Organization", name: "Acme" },
    });
    const page = html(
      `<h2>Current openings</h2><h3>Something Else</h3><script type="application/ld+json">${posting}</script>`,
    );
    const { run, asked } = jev("Something Else");
    const result = await collect({ [PAGE]: response(page) }, run);
    expect(result.jobs.map((job) => job.title)).toEqual(["Line Lead"]);
    expect(asked).toEqual([]);
  });
});

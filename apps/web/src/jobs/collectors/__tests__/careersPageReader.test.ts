import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";
import { z } from "zod";

import { collectCareersPageJobsResult } from "../careersPage";
import { learnCareersPage } from "../careersPageReader";

import { fakeJev } from "@/test/fakeJev";

const PAGE = "https://acme.example.com/careers";
const AskedSchema = z.object({
  candidates: z.record(z.string(), z.object({ line: z.string() })),
});

function reader() {
  const asked: string[] = [];
  const { run } = fakeJev((request) =>
    Object.fromEntries(
      Object.entries(AskedSchema.parse(request.state).candidates).map(
        ([id, { line }]) => {
          asked.push(line);
          const choice = line.startsWith("Welder") ? "open_job" : "not_a_job";
          return [
            id,
            {
              type: "choice" as const,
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

const range = (count: number, line: (index: number) => string) =>
  Array.from({ length: count }, (_, index) => line(index + 1)).join("");
const page = (jobs: string, products = 250) =>
  `<html><head><title>Careers at Acme</title></head><body><main><h1>Careers</h1>
  <p>Acme has built precision parts in Western New York for forty years, and we are hiring in our Cheektowaga shop right now. Come and work with us on brackets, housings and fittings.</p>
  <div class="catalog">${range(products, (index) => `<h4 class="item-${index}">Bracket Model ${index}</h4>`)}</div>
  ${jobs}</main></body></html>`;
const JOBS = `<ul class="jobs">${range(4, (index) => `<li class="job job-${index}"><a class="title" href="/jobs/${index}">Welder ${index}</a></li>`)}</ul>`;

const collect = (html: string, places: string[] | null, run = reader().run) =>
  collectCareersPageJobsResult(
    {
      pageUrl: PAGE,
      organization: "Acme",
      titlePlaces: places,
      maxDetailPages: 0,
    },
    {
      judge: { run },
      retries: 0,
      fetcher: (url) =>
        Promise.resolve({
          ok: url === PAGE,
          status: url === PAGE ? 200 : 404,
          headers: {
            get: (name: string) =>
              ({
                "content-type": "text/html",
                "content-length": String(Buffer.byteLength(html)),
              })[name.toLowerCase()] ?? null,
          },
          text: () => Promise.resolve(url === PAGE ? html : ""),
        }),
    },
  );

describe("a careers page read by where it writes its titles", () => {
  it("learns the place once, then asks only about lines in it", async () => {
    const learned = await learnCareersPage(page(JOBS), PAGE, "Acme", {
      run: reader().run,
    });
    expect(learned?.titles).toHaveLength(4);
    expect(learned?.titlePlaces).toHaveLength(1);

    // Without the place the page is too long to read at all.
    expect((await collect(page(JOBS), null)).status).toBe("failed");
    const { run, asked } = reader();
    const read = await collect(page(JOBS), learned!.titlePlaces, run);
    expect(read.status).toBe("complete");
    expect(read.jobs).toHaveLength(4);
    expect(asked).toHaveLength(4);
  });

  it("fails, never empties, when the page is laid out anew", async () => {
    const { titlePlaces } = (await learnCareersPage(page(JOBS), PAGE, "Acme", {
      run: reader().run,
    }))!;
    const moved = page(
      `<table>${range(4, (index) => `<tr><td>Welder ${index}</td></tr>`)}</table>`,
    );
    const read = await collect(moved, titlePlaces);
    expect(read.status).toBe("failed");
    expect(read.failures[0]?.message).toContain("learned again");
  });

  it("reads a page that says it has none as none", async () => {
    const { titlePlaces } = (await learnCareersPage(page(JOBS), PAGE, "Acme", {
      run: reader().run,
    }))!;
    const none = page("<p>There are no current openings.</p>");
    expect(await collect(none, titlePlaces)).toMatchObject({
      status: "complete",
      jobs: [],
    });
  });

  it("learns no place for a short page, which is read whole", async () => {
    const learned = await learnCareersPage(page(JOBS, 10), PAGE, "Acme", {
      run: reader().run,
    });
    expect(learned).toMatchObject({ titlePlaces: null });
    expect(learned?.titles).toHaveLength(4);
  });
});

import type { CollectorFetcher } from "../types";
import { collectPeopleAdminAtomJobsResult } from "../peopleadmin";
import { collectSuccessFactorsRssJobsResult } from "../successfactors";
import { collectWordPressRestJobsResult } from "../wordpress";
import { sourceTotalFromHtml } from "../xml";
import {
  peopleAdminAtom,
  peopleAdminSearchPage,
  successFactorsRss,
  successFactorsSearchPage,
  successFactorsTileSearchPage,
  wordPressPositions,
} from "./feedFixtures";

function textResponse(body: string, headers: Record<string, string> = {}) {
  const lowered = new Map(
    Object.entries({
      "content-length": String(new TextEncoder().encode(body).byteLength),
      ...headers,
    }).map(([key, value]) => [key.toLowerCase(), value]),
  );
  return {
    ok: true,
    status: 200,
    headers: { get: (name: string) => lowered.get(name.toLowerCase()) ?? null },
    text: async () => body,
  };
}

describe("SuccessFactors RSS collector", () => {
  const config = {
    siteUrl: "https://careers.northeastgrocery.com/Tops",
    sourceId: "tops",
    organization: "Tops Friendly Markets",
  };

  it("scopes the shared feed to the brand path and proves the total", async () => {
    const calls: string[] = [];
    const fetcher: CollectorFetcher = async (url) => {
      calls.push(url);
      return url.includes("/services/rss/job/")
        ? textResponse(successFactorsRss)
        : textResponse(successFactorsSearchPage(2));
    };

    const result = await collectSuccessFactorsRssJobsResult(config, {
      fetcher,
    });

    expect(calls).toEqual([
      "https://careers.northeastgrocery.com/services/rss/job/?locale=en_US&rows=1000",
      "https://careers.northeastgrocery.com/Tops/search/?q=&locale=en_US",
    ]);
    expect(result.status).toBe("complete");
    expect(result.evidence).toEqual({ sourceTotal: 2, outOfScopeCount: 1 });
    expect(result.jobs).toHaveLength(2);
    expect(result.jobs[0]).toMatchObject({
      externalId: "1423609500",
      title: "Buffalo Area Pharmacist Floater",
      location: "Depew, NY, US, 14043",
      employer: "Tops Friendly Markets",
      url: "https://careers.northeastgrocery.com/Tops/job/Depew-Buffalo-Area-Pharmacist-Floater-NY-14043/1423609500/",
      postedAt: "2026-09-24T07:00:00.000Z",
    });
    expect(result.jobs[0]?.applicationUrl).toBe(result.jobs[0]?.url);
    expect(result.jobs[0]?.pay).toBeUndefined();
  });

  it("stays partial when the feed holds fewer jobs than the site states", async () => {
    const fetcher: CollectorFetcher = async (url) =>
      url.includes("/services/rss/job/")
        ? textResponse(successFactorsRss)
        : textResponse(successFactorsSearchPage(3));

    const result = await collectSuccessFactorsRssJobsResult(config, {
      fetcher,
    });

    expect(result.status).toBe("partial");
    expect(result.truncated).toBe(true);
    expect(result.failures[0]?.message).toContain("returned 2 of 3");
  });

  it("stays partial when the search page states no total", async () => {
    const fetcher: CollectorFetcher = async (url) =>
      url.includes("/services/rss/job/")
        ? textResponse(successFactorsRss)
        : textResponse("<html><body>Maintenance</body></html>");

    const result = await collectSuccessFactorsRssJobsResult(config, {
      fetcher,
    });

    expect(result.status).toBe("partial");
    expect(result.failures[0]?.code).toBe("invalid_response");
  });

  it("reads both RMK total label layouts", () => {
    const pattern =
      /\b(?:Showing|Results)\s+\d+\s*(?:to|–|-)\s*\d+\s+of\s+([\d,]+)/i;
    expect(sourceTotalFromHtml(successFactorsTileSearchPage, pattern)).toBe(
      152,
    );
    expect(sourceTotalFromHtml(successFactorsSearchPage(1284), pattern)).toBe(
      1284,
    );
  });
});

describe("PeopleAdmin Atom collector", () => {
  const config = {
    siteUrl: "https://www.ubjobs.buffalo.edu",
    sourceId: "ub",
    organization: "University at Buffalo",
  };

  const postingPage = `<table>
  <tr><th>Posting Category</th><td>Staff</td></tr>
  <tr><th>Salary Range</th><td>$48,000 - $50,000</td></tr>
  <tr><th>Job Type</th><td>Full-Time</td></tr>
  <tr><th>Campus</th><td>South Campus</td></tr>
  <tr><th>Application Deadline Date</th><td>10/31/2026</td></tr>
</table>`;

  it("maps entries with the portal's place and each page's stated facts", async () => {
    const calls: string[] = [];
    const fetcher: CollectorFetcher = async (url) => {
      calls.push(url);
      return url.endsWith(".atom")
        ? textResponse(peopleAdminAtom)
        : url.endsWith("/postings/64503")
          ? textResponse(postingPage)
          : url.endsWith("/postings/64504")
            ? textResponse("<p>No fields.</p>")
            : textResponse(peopleAdminSearchPage(2));
    };

    const result = await collectPeopleAdminAtomJobsResult(
      { ...config, location: "Buffalo, NY" },
      { fetcher },
    );

    expect(calls).toEqual([
      "https://www.ubjobs.buffalo.edu/postings/search.atom",
      "https://www.ubjobs.buffalo.edu/postings/64503",
      "https://www.ubjobs.buffalo.edu/postings/64504",
      "https://www.ubjobs.buffalo.edu/postings/search",
    ]);
    expect(result.status).toBe("complete");
    expect(result.evidence).toEqual({ sourceTotal: 2 });
    expect(result.jobs[0]).toMatchObject({
      externalId: "64503",
      title:
        "Research Operations Coordinator, UBMD Pediatrics - Department of Pediatrics",
      url: "https://www.ubjobs.buffalo.edu/postings/64503",
      description:
        "<div>UBMD Pediatrics is recruiting a Research Operations Coordinator.</div>",
      postedAt: "2026-09-24T20:10:09.000Z",
      location: "Buffalo, NY",
      employmentType: "full_time",
      deadline: "2026-10-31",
    });
    expect(result.jobs[1]).toMatchObject({
      title: "Postdoctoral Associate, Structural Biology Department",
      employmentType: null,
      deadline: null,
    });
  });

  it("keeps a posting whose page fails, as a partial run", async () => {
    const fetcher: CollectorFetcher = async (url) => {
      if (url.endsWith("/postings/64504")) {
        throw new Error("socket hang up");
      }
      return url.endsWith(".atom")
        ? textResponse(peopleAdminAtom)
        : textResponse(peopleAdminSearchPage(2));
    };

    const result = await collectPeopleAdminAtomJobsResult(config, {
      fetcher,
    });

    expect(result.status).toBe("partial");
    expect(result.jobs).toHaveLength(2);
    expect(result.detailFailures).toMatchObject([
      { kind: "detail", externalId: "64504" },
    ]);
  });

  it("follows rel=next pages on the portal host", async () => {
    const [head, tail] = peopleAdminAtom.split(
      "  <entry>\n    <id>https://www.ubjobs.buffalo.edu/postings/64504",
    );
    const firstPage = `${head}  <link rel="next" href="https://www.ubjobs.buffalo.edu/postings/search.atom?page=2"/>\n</feed>`;
    const secondPage = `${peopleAdminAtom.split("  <entry>")[0]}  <entry>\n    <id>https://www.ubjobs.buffalo.edu/postings/64504${tail}`;
    const fetcher: CollectorFetcher = async (url) =>
      url.endsWith("page=2")
        ? textResponse(secondPage)
        : url.endsWith(".atom")
          ? textResponse(firstPage)
          : textResponse(peopleAdminSearchPage(2));

    const result = await collectPeopleAdminAtomJobsResult(config, {
      fetcher,
    });

    expect(result.status).toBe("complete");
    expect(result.jobs.map((job) => job.externalId)).toEqual([
      "64503",
      "64504",
    ]);
  });

  it("stays partial when the portal reports more postings than the feed", async () => {
    const fetcher: CollectorFetcher = async (url) =>
      url.endsWith(".atom")
        ? textResponse(peopleAdminAtom)
        : textResponse(peopleAdminSearchPage(286));

    const result = await collectPeopleAdminAtomJobsResult(config, {
      fetcher,
    });

    expect(result.status).toBe("partial");
    expect(result.failures[0]?.message).toContain("returned 2 of 286");
  });
});

describe("WordPress REST collector", () => {
  const config = {
    apiBaseUrl: "https://westherrjobs.com/wp-json/wp/v2",
    postType: "position",
    locationTaxonomy: "location",
    employmentTaxonomy: "position-type",
    sourceId: "west-herr",
    organization: "West Herr Automotive Group",
  };

  it("maps embedded taxonomy terms and proves completeness from headers", async () => {
    const calls: string[] = [];
    const fetcher: CollectorFetcher = async (url) => {
      calls.push(url);
      return textResponse(JSON.stringify(wordPressPositions), {
        "X-WP-Total": "2",
        "X-WP-TotalPages": "1",
      });
    };

    const result = await collectWordPressRestJobsResult(config, { fetcher });

    expect(calls).toEqual([
      "https://westherrjobs.com/wp-json/wp/v2/position?per_page=100&page=1&_embed=wp%3Aterm",
    ]);
    expect(result.status).toBe("complete");
    expect(result.evidence).toEqual({ sourceTotal: 2 });
    expect(result.jobs[1]).toMatchObject({
      externalId: "5949",
      title: "Parts Warehouse Shipping & Receiving Clerk",
      location: "Buffalo, NY; Rochester, NY; Syracuse, NY",
      url: "https://westherrjobs.com/position/parts-warehouse-shipping-receiving-clerk/",
      description: null,
      employmentType: null,
      opportunityKind: "job",
      postedAt: "2026-06-19T11:49:27Z",
    });
    expect(result.jobs[1]?.pay).toBeUndefined();
  });

  it("pages until X-WP-TotalPages", async () => {
    const calls: string[] = [];
    const fetcher: CollectorFetcher = async (url) => {
      calls.push(url);
      const post = url.includes("&page=1&")
        ? wordPressPositions[0]
        : wordPressPositions[1];
      return textResponse(JSON.stringify([post]), {
        "X-WP-Total": "2",
        "X-WP-TotalPages": "2",
      });
    };

    const result = await collectWordPressRestJobsResult(
      { ...config, pageSize: 1 },
      { fetcher },
    );

    expect(calls).toHaveLength(2);
    expect(result.status).toBe("complete");
    expect(result.jobs).toHaveLength(2);
  });

  it("stays partial without WordPress total headers", async () => {
    const fetcher: CollectorFetcher = async () =>
      textResponse(JSON.stringify(wordPressPositions));

    const result = await collectWordPressRestJobsResult(config, { fetcher });

    expect(result.status).toBe("partial");
    expect(result.failures[0]?.message).toContain("X-WP-Total");
  });
});

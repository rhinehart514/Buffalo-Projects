import "@/jobs/collectors/testRobots";

import { type JobPay } from "@buffalo/schema";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * Readers added after the 2026-10-26 `jobs:audit` run. Kaleida Health's and
 * Catholic Health's Infor Landmark boards were always `js-only` (the posting
 * page is an Angular client); they are now read through the posting form's
 * JSON, as the collector reads them. RecruitFront school postings were
 * flagged `pay-wrong` with "no pay stated" because the reader took their
 * JSON-LD, which omits the page's labeled "Salary/Pay Scale" field. Fixtures
 * are the responses as captured that day, trimmed.
 */

import type {
  CollectorFetcher,
  CollectorFetchOptions,
} from "../../collectors/types";
import type { NormalizedLocation } from "../../schema";
import { classifyJob, type ShownJob } from "../classify";
import {
  readSource,
  statedPayAmounts,
  statedPayPeriod,
  type SourceObservation,
} from "../sourceRead";

const CHECKED_ON = "2026-10-26";
const AUDIT_AGENT =
  "BuffaloProjectsAccuracyAudit/1.0 (+https://buffaloprojects.com/methodology/jobs-and-events)";
const fixtures = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "__fixtures__",
);
const fixture = (name: string) => readFileSync(join(fixtures, name), "utf8");

const KALEIDA_URL =
  "https://css-y9x4ku9mqsygapwx-prd.inforcloudsuite.com/hcm/Jobs/form/JobPosting%281000%2C22549%2C1%29.JobPostingDisplay?navigation=JobPosting%281000%2C22549%2C1%29.JobPostingDisplayNav&csk.JobBoard=KH-EXTERNAL&csk.HROrganization=1000";
const KALEIDA_FORM =
  "https://css-y9x4ku9mqsygapwx-prd.inforcloudsuite.com/hcm/Jobs/form/JobPosting%281000%2C22549%2C1%29.JobPostingDisplay?pageop=load&pagesize=1&csk.JobBoard=KH-EXTERNAL&csk.HROrganization=1000";
const CATHOLIC_URL =
  "https://chsblawsonprd-lm01.cloud.infor.com:1444/lmghr/Jobs/form/JobPosting%28CHS%2C42245%2C2%29.JobPostingDisplay?navigation=JobPosting%28CHS%2C42245%2C2%29.JobPostingDisplayNav&csk.JobBoard=EXTERNAL&csk.HROrganization=CHS";
const CATHOLIC_FORM =
  "https://chsblawsonprd-lm01.cloud.infor.com:1444/lmghr/Jobs/form/JobPosting%28CHS%2C42245%2C2%29.JobPostingDisplay?pageop=load&pagesize=1&csk.JobBoard=EXTERNAL&csk.HROrganization=CHS";

const SESSION = "C.LWSN=anon-session";

interface Request {
  url: string;
  userAgent: string | null;
}

/**
 * A server that answers fixtures by URL. Infor hosts, like the live boards,
 * send a cookieless read through the anonymous SSO servlet and back first.
 */
function server(pages: ReadonlyMap<string, string>): {
  options: CollectorFetchOptions;
  requests: Request[];
} {
  const requests: Request[] = [];
  const fetcher: CollectorFetcher = async (url, init) => {
    const headers = new Headers(init?.headers);
    requests.push({ url, userAgent: headers.get("user-agent") });
    const parsed = new URL(url);
    const infor = /infor/u.test(parsed.hostname);
    let response: Response;
    if (infor && parsed.pathname === "/sso/SSOServlet") {
      response = new Response(null, {
        status: 302,
        headers: new Headers([
          ["location", parsed.searchParams.get("_ssoOrigUrl") ?? ""],
          ["set-cookie", `${SESSION}; Path=/; Secure; HttpOnly`],
          ["content-length", "0"],
        ]),
      });
    } else if (infor && !headers.get("cookie")?.includes(SESSION)) {
      response = new Response(null, {
        status: 302,
        headers: {
          location: `${parsed.origin}/sso/SSOServlet?_action=LOGINASSERT&_ssoOrigUrl=${encodeURIComponent(url)}`,
          "content-length": "0",
        },
      });
    } else {
      const body = pages.get(url);
      response = new Response(body ?? "", {
        status: body === undefined ? 404 : 200,
      });
    }
    return {
      ok: response.ok,
      status: response.status,
      url,
      headers: response.headers,
      body: response.body,
      text: () => response.text(),
    };
  };
  return {
    options: { retries: 0, userAgent: AUDIT_AGENT, fetcher },
    requests,
  };
}

function place(city: string, postalCode: string | null = null) {
  const display = `${city}, NY${postalCode ? `, ${postalCode}` : ""}, US`;
  return {
    original: null,
    display,
    address: null,
    city,
    region: "NY",
    postalCode,
    country: "US",
    workMode: "unknown",
    latitude: null,
    longitude: null,
  } satisfies NormalizedLocation;
}

function shown(overrides: Partial<ShownJob>): ShownJob {
  return {
    jobId: "audit:1",
    sourceId: "audit",
    employer: "Employer",
    title: "Role",
    url: null,
    location: place("Buffalo"),
    employmentType: "unknown",
    postedAt: null,
    pay: null,
    payText: null,
    hasDescription: true,
    ...overrides,
  };
}

function hourly(min: number, max: number = min): JobPay {
  return { min, max, period: "hour", currency: "USD" };
}

function postingOf(observation: SourceObservation) {
  if (observation.kind !== "posting") {
    throw new Error(`expected a posting, got ${JSON.stringify(observation)}`);
  }
  return observation.posting;
}

describe("Infor Landmark reader", () => {
  it("reads a Kaleida posting through the form's JSON with an anonymous session", async () => {
    const { options, requests } = server(
      new Map([
        [
          KALEIDA_FORM,
          fixture("infor-kaleida-physical-therapist-2026-10-26.json"),
        ],
      ]),
    );
    const observation = await readSource(
      { url: KALEIDA_URL, applicationUrl: KALEIDA_URL },
      options,
    );
    const posting = postingOf(observation);
    expect(posting).toMatchObject({
      via: "infor-api",
      titles: ["Physical Therapist"],
      location: { city: "Cheektowaga", region: "NY" },
      employmentType: "full_time",
      postedOn: "2026-07-29",
    });
    expect(posting.payAmounts).toEqual(expect.arrayContaining([43.49, 54.26]));
    expect(posting.descriptionChars).toBeGreaterThan(200);
    // Board → SSO servlet → board, all on the board's own host.
    expect(requests.map((request) => new URL(request.url).pathname)).toEqual([
      "/hcm/Jobs/form/JobPosting%281000%2C22549%2C1%29.JobPostingDisplay",
      "/sso/SSOServlet",
      "/hcm/Jobs/form/JobPosting%281000%2C22549%2C1%29.JobPostingDisplay",
    ]);
    // The SSO servlet only passes Mozilla/… agents; the audit still names itself.
    expect(
      requests.every(
        (request) =>
          request.userAgent === `Mozilla/5.0 (compatible; ${AUDIT_AGENT})`,
      ),
    ).toBe(true);

    expect(
      classifyJob(
        shown({
          title: "Physical Therapist",
          location: place("Cheektowaga"),
          employmentType: "full_time",
          postedAt: "2026-07-29",
          pay: hourly(43.49, 54.26),
        }),
        observation,
        CHECKED_ON,
      ),
    ).toMatchObject({ verdict: "exact" });
  });

  it("reads Catholic Health's posted salary range and work type", async () => {
    const { options } = server(
      new Map([
        [
          CATHOLIC_FORM,
          fixture("infor-catholic-health-app-surgical-2026-10-26.json"),
        ],
      ]),
    );
    const observation = await readSource(
      { url: CATHOLIC_URL, applicationUrl: CATHOLIC_URL },
      options,
    );
    expect(postingOf(observation)).toMatchObject({
      via: "infor-api",
      titles: ["Advanced Practice Provider - Surgical Services N MHB"],
      location: { city: "Buffalo" },
      employmentType: "per_diem",
      // The form leaves the posting date empty; it goes unchecked.
      postedOn: null,
      payAmounts: [61.23, 91.85],
    });
    expect(
      classifyJob(
        shown({
          title: "Advanced Practice Provider - Surgical Services N MHB",
          employmentType: "per_diem",
          postedAt: "2026-02-05",
          pay: hourly(61.23, 91.85),
        }),
        observation,
        CHECKED_ON,
      ),
    ).toMatchObject({ verdict: "exact" });
    expect(
      classifyJob(
        shown({ employmentType: "full_time", pay: hourly(61.23, 91.85) }),
        observation,
        CHECKED_ON,
      ),
    ).toMatchObject({
      verdict: "error",
      errors: [
        { type: "title" },
        { type: "employment-type", shown: "full_time", source: "per_diem" },
      ],
    });
  });

  it("calls a posting the board says does not exist closed", async () => {
    const { options } = server(
      new Map([
        [KALEIDA_FORM, fixture("infor-kaleida-missing-2026-10-26.json")],
      ]),
    );
    const observation = await readSource(
      { url: KALEIDA_URL, applicationUrl: KALEIDA_URL },
      options,
    );
    expect(observation).toMatchObject({
      kind: "closed",
      evidence: "source-marked-closed",
    });
    expect(classifyJob(shown({}), observation, CHECKED_ON)).toMatchObject({
      verdict: "error",
      errors: [{ type: "closed" }],
    });
  });

  it("is unreachable, not js-only, when the session never takes", async () => {
    const { options } = server(
      new Map([
        [KALEIDA_FORM, "<html><body>Candidate Experience</body></html>"],
      ]),
    );
    expect(
      await readSource({ url: KALEIDA_URL, applicationUrl: null }, options),
    ).toMatchObject({ kind: "unverifiable", reason: "unreachable" });
  });
});

describe("RecruitFront reader", () => {
  const SPRINGVILLE =
    "https://springvillegi.recruitfront.com/JobPosting?JID=60464";
  const WEST_SENECA =
    "https://wscschools.recruitfront.com/JobPosting?JID=79186";
  const E1_BOCES = "https://e1boces.recruitfront.com/JobPosting?JID=85265";
  const E2_BOCES = "https://e2ccb.recruitfront.com/JobPosting?JID=87036";

  async function read(url: string, name: string) {
    const { options } = server(new Map([[url, fixture(name)]]));
    return readSource({ url, applicationUrl: url }, options);
  }

  it("reads the labeled Salary/Pay Scale field the JSON-LD leaves out", async () => {
    const observation = await read(
      SPRINGVILLE,
      "recruitfront-springville-bus-driver-2026-10-26.html",
    );
    expect(postingOf(observation)).toMatchObject({
      via: "recruitfront-page",
      titles: ["Substitute Bus Driver"],
      location: { city: "Springville", postalCode: "14141" },
      postedOn: "2025-01-30",
      payAmounts: [21.5],
      payPeriod: "hour",
    });
    // The 2026-10-26 run's false "pay-wrong … source: no pay stated".
    expect(
      classifyJob(
        shown({
          title: "Substitute Bus Driver",
          location: place("Springville", "14141"),
          postedAt: "2025-01-30T00:00:00-05:00",
          pay: hourly(21.5),
        }),
        observation,
        CHECKED_ON,
      ),
    ).toMatchObject({ verdict: "exact" });
  });

  it('reads "p/hr." as an hourly rate', async () => {
    const observation = await read(
      WEST_SENECA,
      "recruitfront-west-seneca-lifeguard-2026-10-26.html",
    );
    expect(postingOf(observation)).toMatchObject({
      titles: ["Lifeguard"],
      payAmounts: [19],
      payPeriod: "hour",
    });
    expect(statedPayAmounts("Lifeguard $19.00 p/hr.")).toEqual([19]);
    expect(statedPayAmounts("Lifeguard $19.00 p/h")).toEqual([19]);
  });

  it("flags a day rate shown as an hourly one", async () => {
    const observation = await read(
      E1_BOCES,
      "recruitfront-e1boces-substitute-teachers-2026-10-26.html",
    );
    expect(postingOf(observation)).toMatchObject({
      payAmounts: [140, 230],
      payPeriod: "day",
    });
    const job = shown({
      title: "Substitute Teachers, Special Education",
      location: place("West Seneca", "14224"),
      postedAt: "2026-06-29",
    });
    expect(
      classifyJob({ ...job, pay: hourly(140, 230) }, observation, CHECKED_ON),
    ).toMatchObject({
      verdict: "error",
      errors: [
        {
          type: "pay-wrong",
          shown: "$140-$230/hour",
          source: "$140, $230 per day",
        },
      ],
    });
    expect(
      classifyJob(
        { ...job, pay: { ...hourly(140, 230), period: "day" } },
        observation,
        CHECKED_ON,
      ),
    ).toMatchObject({ verdict: "exact" });
  });

  it("reads pay from the description when the page has no pay field", async () => {
    const observation = await read(
      E2_BOCES,
      "recruitfront-e2ccb-maintenance-mechanics-2026-10-26.html",
    );
    expect(postingOf(observation)).toMatchObject({
      via: "recruitfront-page",
      payAmounts: [21.36],
      payPeriod: null,
    });
    expect(
      classifyJob(
        shown({
          title: "Substitute Building Maintenance Mechanics",
          location: place("Angola", "14006"),
          postedAt: "2026-07-21",
          // The posting's "Appointment: Temporary", read since 2026-10-26.
          employmentType: "temporary",
          pay: hourly(21.36),
        }),
        observation,
        CHECKED_ON,
      ),
    ).toMatchObject({ verdict: "exact" });
  });

  it("reads the description's pay when the pay field has no dollar amount", async () => {
    // Cleveland Hill's "Salary/Pay Scale" is a bare "16.80"; the
    // description says "RATE OF PAY: $16.80".
    const observation = await read(
      "https://clevehill.recruitfront.com/JobPosting?JID=86339",
      "recruitfront-cleveland-hill-food-service-2026-10-26.html",
    );
    expect(postingOf(observation)).toMatchObject({
      payAmounts: [16.8],
      payPeriod: null,
    });
  });

  it("takes a band the description lists inside the pay field's span", async () => {
    // "$18,828.80 - $46,483.60" spans the master's ($20,840.00 - $46,483.60)
    // and bachelor's ($18,828.80 - $39,734.80) schedules.
    const observation = await read(
      "https://sweethomeschools.recruitfront.com/JobPosting?JID=92004",
      "recruitfront-sweet-home-french-teacher-2026-10-26.html",
    );
    const job = shown({
      title: "World Languages Teacher - French (.4 FTE) (Anticipated Opening)",
      location: place("Amherst", "14228"),
      postedAt: "2026-10-23",
    });
    for (const [min, max] of [
      [20_840, 46_483.6],
      [18_828.8, 46_483.6],
    ] as const) {
      expect(
        classifyJob(
          { ...job, pay: { min, max, period: "year", currency: "USD" } },
          observation,
          CHECKED_ON,
        ),
      ).toMatchObject({ verdict: "exact" });
    }
    expect(
      classifyJob(
        {
          ...job,
          pay: { min: 20_840, max: 50_000, period: "year", currency: "USD" },
        },
        observation,
        CHECKED_ON,
      ),
    ).toMatchObject({ verdict: "error", errors: [{ type: "pay-wrong" }] });
  });

  it("reads the closed notice inside the page's WebForms form", async () => {
    const url = "https://wscschools.recruitfront.com/JobPosting?JID=99999999";
    expect(
      await read(
        url,
        "recruitfront-west-seneca-no-longer-active-2026-10-26.html",
      ),
    ).toMatchObject({ kind: "closed", evidence: "closed-notice" });
  });
});

describe("pay wording", () => {
  it("names the one period a pay field states", () => {
    expect(statedPayPeriod("$140 - $230 per 6 hr day")).toBe("day");
    expect(statedPayPeriod("$19.00 p/hr.")).toBe("hour");
    expect(statedPayPeriod("$23.18 - $26.00/hr")).toBe("hour");
    expect(statedPayPeriod("$45,000 per year")).toBe("year");
    expect(statedPayPeriod("$50-55,000")).toBeNull();
    expect(statedPayPeriod("$16/hour, $120 per day")).toBeNull();
  });

  it("reads a shown range that shares one dollar sign as the source does", () => {
    const observation: SourceObservation = {
      kind: "posting",
      applyLinkBroken: false,
      posting: {
        via: "recruitfront-page",
        titles: [],
        location: null,
        employmentType: null,
        postedOn: null,
        payAmounts: [50, 55_000],
        descriptionChars: null,
      },
    };
    expect(
      classifyJob(shown({ payText: "$50-55,000" }), observation, CHECKED_ON),
    ).toMatchObject({ verdict: "exact" });
  });
});

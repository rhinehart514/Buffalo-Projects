import { describe, expect, it } from "vitest";

import { boardConfig, boardSystemFromUrl, collectorSchema } from "./boards";
import { detectEmployer, isPlanVehicle, type FinderDeps } from "./detect";
import {
  casedAs,
  displayName,
  domainGuesses,
  isDirectoryHost,
  isParkedPage,
  namesEmployer,
  namesWesternNewYork,
  onlyWnyAddresses,
  ownsAddress,
  publicName,
} from "./names";
import { openingsOnPage } from "./pages";
import { registeredSources } from "./registered";
import { needsCheck, settleDuplicates } from "./run";
import type { EmployerTarget } from "./types";
import { isChallengePage, type FinderWeb } from "./web";

import { employerIdentityKey } from "@/publicData/employerNames";

const context = {
  organization: "Acme Gear",
  city: "Lancaster",
  html: "",
  pageUrl: "https://acmegear.com/careers",
};

describe("proving a website", () => {
  it("wants the employer's name and a Western New York place", () => {
    expect(
      namesEmployer("Jim's Steakout since 1981", "JIMS STEAKOUT", "x.com"),
    ).toBe(true);
    expect(namesWesternNewYork("Cheektowaga, NY 14225", "Buffalo")).toBe(true);
    expect(namesWesternNewYork("Fort Wayne, IN 46845", "Buffalo")).toBe(false);
  });

  it("refuses a namesake's partial name, a parked domain and a directory", () => {
    expect(
      namesEmployer(
        "Independent living aids",
        "WESTERN NEW YORK INDEPENDENT LIVING, INC.",
        "independentliving.com",
      ),
    ).toBe(false);
    expect(
      namesEmployer(
        "Commercial Cleaning Services near Buffalo",
        "COMMERCIAL CLEANING SERVICES",
        "commercialcleaning-janiking.com",
        false,
        "janiking.com",
      ),
    ).toBe(false);
    expect(isParkedPage("<p>This domain is for sale</p>")).toBe(true);
    expect(isDirectoryHost("clarencechamber.org")).toBe(true);
  });

  it("does not take a guessed site that only mentions the name", () => {
    const news = "<title>Buffalo.com</title><p>Buffalo City Cemetery tour</p>";
    expect(ownsAddress(news, "BUFFALO CITY CEMETERY", "buffalo.com")).toBe(
      false,
    );
    expect(
      ownsAddress("<title>Moog</title>", "MOOG, INC.", "www.moog.com"),
    ).toBe(true);
  });

  it("guesses the addresses employers use", () => {
    expect(domainGuesses("PEOPLE INC.", "624310")).toContain("people-inc.org");
    expect(displayName("MOOG")).toBe("Moog");
  });

  it("calls a site local only when every address it prints is in WNY", () => {
    expect(onlyWnyAddresses("1 Main St, Buffalo, NY 14202")).toBe(true);
    expect(onlyWnyAddresses("Buffalo, NY 14202 and Erie, PA 16501")).toBe(
      false,
    );
  });

  it("knows a filing that hires no one", () => {
    expect(isPlanVehicle("KENMORE TEACHERS ASSOCIATION")).toBe(true);
    expect(isPlanVehicle("ACME GEAR")).toBe(false);
  });
});

describe("board URLs", () => {
  const boards: Array<[string, string]> = [
    ["https://acme.wd1.myworkdayjobs.com/en-US/External", "workday-cxs"],
    ["https://job-boards.greenhouse.io/acme", "greenhouse-board-api"],
    ["https://jobs.lever.co/acme", "lever-postings-api"],
    ["https://careers-acme.icims.com/jobs/search", "icims-portal"],
    [
      "https://recruiting.paylocity.com/recruiting/jobs/All/12e25827-bf2d-4260-9e2c-5850b67ab5e5/Acme",
      "paylocity-board",
    ],
    [
      "https://workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html?cid=ba9e7b01-06c5-40a6-b66b-2198b856b599",
      "adp-workforce-now",
    ],
    ["https://acme.isolvedhire.com/jobs/", "isolved-hire-sitemap"],
    ["https://acme.applicantstack.com/x/openings", "applicantstack-board"],
    ["https://jobs.crelate.com/portal/acme", "crelate-rss"],
    [
      "https://css-x-prd.inforcloudsuite.com/hcm/Jobs/form/JobBoard(1000,ACME-EXTERNAL).JobBoardForm",
      "infor-landmark-jobs",
    ],
    [
      "https://acme.eightfold.ai/careers?domain=acme.com",
      "eightfold-career-site",
    ],
    ["https://acme.schoolspring.com/", "schoolspring-board"],
    ["https://acme.pinpointhq.com/", "pinpoint-postings-json"],
    ["https://acme.prismhr-hire.com/job/1/clerk", "prismhr-hire-rss"],
    ["https://acme.recruitfront.com/JobBoard", "recruitfront-board"],
    ["https://pod9.app.loxo.co/agency/careers/acme", "loxo-board"],
    ["https://acme.careerplug.com/jobs/123/apps/new", "jsonld-list"],
    ["https://careers.hireology.com/acme/123/description", "jsonld-list"],
  ];
  it.each(boards)("%s reads as %s, valid for its collector", (url, adapter) => {
    const system = boardSystemFromUrl(url)!;
    const found = boardConfig({ system, url, evidence: "url" }, context);
    expect(found?.collector.adapter).toBe(adapter);
    expect(() =>
      collectorSchema(adapter).parse(found?.collector),
    ).not.toThrow();
  });

  it("builds nothing from UKG or an employee sign-in", () => {
    const ukg =
      "https://recruiting2.ultipro.com/ACM1000/JobBoard/12e25827-bf2d-4260-9e2c-5850b67ab5e5";
    expect(boardSystemFromUrl(ukg)).toBe("ukg");
    expect(
      boardConfig({ system: "ukg", url: ukg, evidence: "url" }, context),
    ).toBeNull();
    expect(
      boardSystemFromUrl("https://www.paycomonline.net/v4/ee/web.php/login"),
    ).toBeNull();
  });
});

describe("own-site openings", () => {
  const read = (body: string, url = "https://acme.com/careers") =>
    openingsOnPage(body, url).how;

  it("reads a list of titles, or a list of PDFs under open positions", () => {
    expect(
      read("<h3>Welder</h3><h3>CNC Machinist</h3><p>Apply today</p>"),
    ).toBe("titles");
    expect(
      read(
        '<h2>Available Positions</h2><a href="/a.pdf">Legal Secretary</a><a href="/b.pdf">Legal Assistant</a>',
      ),
    ).toBe("titles");
  });

  it("reads nothing from benefits, staff names, news or a contact page", () => {
    expect(
      read(
        "<li>A professional environment</li><li>Mentorship for engineers</li><p>Apply</p>",
      ),
    ).toBeNull();
    expect(
      read(
        "<li>Kenia Caraballo, Senior Recruiter Coordinator</li><p>Apply</p>",
      ),
    ).toBeNull();
    expect(
      read(
        "<h4>WILLIAM STEWART, Engineer, LAPP</h4><p>Dave Perry Marketing Specialist ,</p><form><label>Supervisor</label></form><p>Apply</p>",
      ),
    ).toBeNull();
    const list = "<h3>Welder</h3><h3>Driver</h3><p>Apply</p>";
    expect(read(list, "https://acme.com/tag/jobs/")).toBeNull();
    expect(read(list, "https://acme.com/Home/ContactUs")).toBeNull();
  });
});

const PAYLOCITY =
  "https://recruiting.paylocity.com/recruiting/jobs/All/00afc7c2-1506-479b-a0b5-6ff5f34a4df1";

/** A web of fixed pages; anything else does not exist. */
function fakeWeb(
  pages: Record<string, string>,
  disallow: RegExp | null = null,
): FinderWeb {
  return {
    get: (url) =>
      Promise.resolve(
        pages[url] === undefined
          ? { ok: false, why: "http", url, detail: "HTTP 404" }
          : { ok: true, url, html: pages[url] },
      ),
    allowed: (url) =>
      Promise.resolve(
        disallow?.test(url)
          ? {
              allowed: false,
              reason: "disallowed",
              robotsUrl: `${new URL(url).origin}/robots.txt`,
              rule: { directive: "disallow", pattern: "/" },
              agent: "*",
            }
          : { allowed: true, rule: null },
      ),
    resolves: (host) =>
      Promise.resolve(Object.keys(pages).includes(`https://${host}/`)),
  };
}

const deps = (web: FinderWeb): FinderDeps => ({
  web,
  registered: registeredSources(employerIdentityKey, [
    {
      source: {
        sourceId: "carrier",
        organization: "Carrier Process Equipment Group",
        sourceUrl: PAYLOCITY,
      },
      collector: { adapter: "paylocity-board", boardUrl: PAYLOCITY },
    },
  ]),
  today: "2026-12-25",
});

const target: EmployerTarget = {
  name: "ACME GEAR, INC.",
  city: "Lancaster",
  businessCode: "332710",
  activeParticipants: 80,
};

const home = (body: string) =>
  `<title>Acme Gear</title><p>Acme Gear, Lancaster, NY 14086</p><a href="/careers">Careers</a>${body}`;

describe("registeredSources", () => {
  it("knows a board already read, whatever the candidate is called", () => {
    const { registered } = deps(fakeWeb({}));
    const candidate = (boardUrl: string) => ({
      source: { sourceId: "x", organization: "Tonawanda Plant" },
      collector: { adapter: "paylocity-board", boardUrl },
    });
    expect(registered.byCandidate(candidate(PAYLOCITY))).toBe("carrier");
    expect(
      registered.byCandidate(
        candidate(PAYLOCITY.replace(/[0-9a-f]{8}-/u, "00000000-")),
      ),
    ).toBeNull();
  });
});

describe("detectEmployer", () => {
  const run = (careers: string, extra: Partial<EmployerTarget> = {}) =>
    detectEmployer(
      { ...target, ...extra },
      deps(
        fakeWeb({
          "https://acmegear.com/": home(""),
          "https://acmegear.com/careers": careers,
        }),
      ),
    );

  it("emits a careers-page candidate for an own-site list", async () => {
    const check = await run("<h3>Welder</h3><h3>Machinist</h3><p>Apply</p>");
    expect(check.status).toBe("candidate");
    expect(check.candidate?.collector).toMatchObject({
      adapter: "careers-page",
      pageUrl: "https://acmegear.com/careers",
    });
    expect(check.candidate?.policy.localInventory).toBe(true);
    expect(check.candidate?.source.sector).toBe("manufacturing");
  });

  it("knows a board another name already reads", async () => {
    const check = await run(`<a href="${PAYLOCITY}">Openings</a>`);
    expect(check).toMatchObject({
      status: "already-registered",
      registeredAs: "carrier",
    });
  });

  it("says when a careers page lists nothing", async () => {
    const check = await run("<p>Send us your resume.</p>");
    expect(check.status).toBe("no-openings-listed");
  });

  it("refuses a proposed site that never names the employer", async () => {
    const check = await detectEmployer(
      { ...target, website: "https://other.com/" },
      deps(fakeWeb({ "https://other.com/": "<p>Buffalo, NY 14202</p>" })),
    );
    expect(check.status).toBe("no-website-found");
    expect(check.website).toBeNull();
  });
});

describe("resuming", () => {
  it("rechecks only with force or a proposal not yet tried", async () => {
    const done = await detectEmployer(target, deps(fakeWeb({})));
    expect(needsCheck(target, done, false)).toBe(false);
    expect(
      needsCheck({ ...target, website: "https://new.com/" }, done, false),
    ).toBe(true);
    expect(needsCheck(target, done, true)).toBe(true);
  });

  it("gives one board to one filing", async () => {
    const first = await detectEmployer(
      target,
      deps(
        fakeWeb({
          "https://acmegear.com/": home(""),
          "https://acmegear.com/careers":
            "<h3>Welder</h3><h3>Driver</h3><p>Apply</p>",
        }),
      ),
    );
    const [, second] = settleDuplicates([first, { ...first, name: "ACME 2" }]);
    expect(second).toMatchObject({
      status: "already-registered",
      candidate: null,
    });
  });
});

describe("a bot challenge", () => {
  it("is recognized, and an ordinary page is not", () => {
    expect(isChallengePage(403, "<title>Just a moment...</title>")).toBe(true);
    expect(isChallengePage(200, "<title>Careers</title> captcha")).toBe(false);
  });
});

describe("a trade name", () => {
  const filing: EmployerTarget = {
    name: "NGB CORPORATION",
    city: "Amherst",
    zip: "14228",
    businessCode: "334500",
    website: "https://stellartech.com/",
    tradeName: "Stellar Technology",
  };
  const site = (address: string) =>
    deps(
      fakeWeb({
        "https://stellartech.com/": `<p>STELLAR TECHNOLOGY, ${address}. Stellar Technology</p><a href="/careers">Careers</a>`,
        "https://stellartech.com/careers":
          "<table><tr><td>&bull; <a href='/a.pdf'>Assembler</a></td><td><a href='/b.pdf'>Test Technician</a></td></tr></table><p>We are hiring</p>",
      }),
    );

  it("names the source, keeps the filed name, and says how it is tied", async () => {
    const check = await detectEmployer(filing, site("Amherst, NY 14228"));
    expect(check.website?.tie).toBe("zip");
    expect(check.candidate?.source.organization).toBe("Stellar Technology");
    expect(check.candidate?.collector).toMatchObject({
      organizationAliases: ["Ngb"],
    });
    const other = await detectEmployer(filing, site("Buffalo, NY 14202"));
    expect(other.website?.tie).toBe("unverified");
  });
});

describe("public names and places", () => {
  it("drops the legal shell and keeps the site's capitals", () => {
    expect(publicName("ACME OPERATING, LLC")).toBe("Acme");
    expect(publicName("SMITH AND HOLDINGS")).toBe("Smith");
    expect(casedAs("Pcb Piezotronics", "PCB Piezotronics, PCB sensors")).toBe(
      "PCB Piezotronics",
    );
  });

  it("is local only when no address is elsewhere", () => {
    expect(onlyWnyAddresses("Visit us in Orchard Park, NY")).toBe(true);
    expect(onlyWnyAddresses("Buffalo, NY 14202. Rochester, NY")).toBe(false);
    expect(onlyWnyAddresses("Buffalo, NY 14202. Cleveland, OH")).toBe(false);
  });
});

describe("public names from cut-off filings and shouting menus", () => {
  it("drops the cut-off tail and legal form", () => {
    expect(publicName("GIRL SCOUTS OF WESTERN NEW YORK, IN")).toBe(
      "Girl Scouts of Western New York",
    );
    expect(publicName("WATTS ARCHITECTURE & ENGINEERING, D.P.C.")).toBe(
      "Watts Architecture & Engineering",
    );
  });

  it("keeps small words and hyphenated tails as they are", () => {
    expect(
      casedAs("Lexington Co-op School of Art", "CO-OP SCHOOL OF ART Lexington"),
    ).toBe("Lexington CO-op SCHOOL of ART");
  });
});

describe("another company's board and a place merely mentioned", () => {
  it("still counts a site as local when it only mentions a city", () => {
    expect(
      onlyWnyAddresses(
        "South Wales, NY 14139. A museum in Charlotte, NC used our tile.",
      ),
    ).toBe(true);
    expect(
      onlyWnyAddresses("Sanborn, NY 14132. 1122 Bethel Road Coppell, TX 75019"),
    ).toBe(false);
  });
});

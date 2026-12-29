// @vitest-environment node

import { createHash } from "node:crypto";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import {
  createPublicMcpServer,
  type PublicMcpServerOptions,
} from "./publicServer";

import type { SearchGaps } from "@/demand/publicGaps";
import { FIXTURE_FUNDING_SNAPSHOT } from "@/funding/federal/__fixtures__/snapshot";
import type { PublicFinds } from "@/inbox/findsRuntime";
import { createInboxStore } from "@/inbox/store";
import {
  organizationRecordFixture,
  organizationSourceFixture,
} from "@/organizationRecord/testFixtures";
import idaRows from "@/publicRecords/__fixtures__/ida-project-rows.json";
import slaRows from "@/publicRecords/__fixtures__/sla-pending-rows.json";
import { loadArtsAwards, searchArtsAwards } from "@/publicRecords/arts";
import { readCityRecords } from "@/publicRecords/city/read";
import { searchFilings } from "@/publicRecords/filings";
import { normalizeIdaRow } from "@/publicRecords/idaProjects";
import { normalizeLiquorRow } from "@/publicRecords/liquorLicenses";
import { socrataClient } from "@/publicRecords/socrata";
import {
  BUFFALO_HOST,
  BUFFALO_LICENSES,
  BUFFALO_PERMITS,
  BUFFALO_ZONING,
  IDA_PROJECTS,
  SLA_PENDING_LICENSES,
} from "@/publicRecords/sources";
import { uncachedRead } from "@/publicRecords/timedRead";
import { createFirestoreFixture } from "@/test/firestoreFixture";

/**
 * What an agent reads from each of these tools, kept so that moving one can't
 * quietly change a name, a hint, a field or an answer. The snapshot holds each
 * tool's hints and fields, each refusal's words, and a short digest of the
 * rest: when only a digest changes, compare the answer before and after it.
 */
const AT = "2026-12-10T15:00:00.000Z";
const NOW = new Date(AT);
const down = async (): Promise<never> => {
  throw new Error("The source is down");
};
const optedOut = (name: string) => /opted out/iu.test(name);

const record = organizationRecordFixture();
const second = organizationRecordFixture({
  id: "organization:two",
  slug: "two-organization",
  displayName: "Two Organization",
  canonicalWebsite: "https://two.example",
  aliases: [],
});
const repository = {
  get: async (id: string) =>
    [record, second].find((each) => each.id === id) ?? null,
  getBySlug: async (slug: string) =>
    [record, second].find((each) => each.slug === slug) ?? null,
  list: async () => [record, second],
  listIdentityResolutions: async () => [],
  listSourceConnections: async () => [organizationSourceFixture()],
};
const readOrganizationPage: PublicMcpServerOptions["readOrganizationPage"] =
  async () => ({
    offerings: [
      {
        id: "offering-one",
        kind: "program",
        title: "Open shop",
        description: "Use the tools.",
        audience: "",
        action: "Visit",
        url: "https://organization.example/shop",
        deadline: null,
      },
    ],
    openRoles: {
      asOf: AT,
      historyStart: AT,
      closedMedian: { days: 20, postings: 3 },
      roles: [
        {
          id: "role:1",
          jobId: "job-1",
          title: "Machinist",
          place: "Buffalo",
          href: "/jobs/job-1",
          days: 3,
          floor: false,
          returns: 0,
          pay: "$25 an hour",
          applyHref: "https://organization.example/apply",
          said: null,
        },
      ],
    },
    pulse: { lines: [], checked: null, standsBehind: "Public listings" },
  });

const license = (id: string, businessname: string, dbaname?: string) => ({
  uniqkey: `k${id}`,
  licenseno: id,
  descript: "Restaurant",
  issdttm: "2023-01-05T00:00:00.000",
  expdttm: "2024-01-05T00:00:00.000",
  address: "341 DELAWARE",
  businessname,
  dbaname,
});
const CITY = new Map<string, readonly object[]>([
  [
    BUFFALO_PERMITS.id,
    [
      {
        apno: "GC1",
        aptype: "GC",
        issued: "2026-05-04T00:00:00.000",
        value: "9",
      },
    ],
  ],
  [
    BUFFALO_LICENSES.id,
    [
      license("1", "ELM CAFE LLC"),
      license("2", "DOE, JANE"),
      license("3", "OPTED OUT LLC"),
    ],
  ],
  [BUFFALO_ZONING.id, [{ hsenofr: "341", street: "DELAWARE", gcode: "N-1C" }]],
]);
const ARTS = [
  {
    grant_year: "2025",
    grantee: "Elm Dance Company",
    city: "Buffalo",
    county: "Erie",
    program: "Dance",
    category: "General Support",
    grant_amount: "10000",
  },
  {
    grant_year: "2024",
    grantee: "Lake Arts Council",
    city: "Jamestown",
    county: "Chautauqua",
    program: "Individual Artists",
    category: "Support for Artists",
    project_title: "Jane Doe: Lake Songs",
    grant_amount: "8000",
  },
];
const cityFetch =
  (up: boolean) =>
  async (url: string): Promise<Response> => {
    const read = new URL(url);
    const id = /([a-z0-9]{4}-[a-z0-9]{4})\.json$/u.exec(read.pathname)?.[1];
    if (!up || !id) {
      return new Response("", { status: 503 });
    }
    if (read.pathname.startsWith("/api/views/")) {
      return Response.json({ rowsUpdatedAt: 1_790_000_000 });
    }
    const group = read.searchParams.get("$group");
    return Response.json(
      group === "street"
        ? [{ street: "DELAWARE" }, { street: "ALLEN" }]
        : group === "descript"
          ? [{ descript: "Restaurant", total: "3" }]
          : (CITY.get(id) ?? (read.hostname === BUFFALO_HOST ? [] : ARTS)),
    );
  };

const seen = { firstSeenAt: AT, lastSeenAt: AT, leftListAt: null };
const dataset = { rowsUpdatedAt: AT, retrievedAt: AT, ledgerSince: AT };
const filings = {
  schemaVersion: 1 as const,
  generatedAt: AT,
  liquorLicenses: {
    dataset: { ...SLA_PENDING_LICENSES, ...dataset },
    records: slaRows.flatMap((row) => {
      const read = normalizeLiquorRow(row, AT);
      return read.kind === "record" ? [{ ...read.record, ledger: seen }] : [];
    }),
  },
  idaProjects: {
    dataset: { ...IDA_PROJECTS, ...dataset },
    records: idaRows.flatMap((row) => {
      const read = normalizeIdaRow(row, AT);
      return read.kind === "record" ? [{ ...read.record, ledger: seen }] : [];
    }),
  },
};

const gap = (kind: "job" | "event") => ({
  kind,
  term: `${kind}-topic`,
  label: `A ${kind} topic`,
  searchesAtLeast: 30,
  days: 12,
});
const gaps: SearchGaps = {
  window: { since: "2026-11-28", until: "2026-12-25" },
  updatedAt: AT,
  gaps: [gap("job"), gap("event")],
  floor: { days: 5, searches: 10 },
  note: "Counts searches.",
};

const PAGE = "https://fund.example.org/apply";
const finds = (over: Partial<PublicFinds> = {}): PublicFinds => ({
  limit: async () => null,
  limitAll: async () => null,
  listed: async () => [],
  readPage: async () => ({
    ok: true,
    url: PAGE,
    title: "Lakeside Seed Fund",
    markdown: "A grant.",
  }),
  store: createInboxStore(createFirestoreFixture().db),
  jev: null,
  published: () => [],
  now: () => NOW,
  ...over,
});

const up = (over: Partial<PublicMcpServerOptions> = {}) =>
  createPublicMcpServer({
    organizationRepository: repository,
    readOrganizationPage,
    federalFunding: {
      read: async () => FIXTURE_FUNDING_SNAPSHOT,
      today: () => "2026-12-06",
    },
    publicRecords: {
      lookUp: (query) =>
        readCityRecords(query, {
          buffalo: socrataClient(cityFetch(true), { host: BUFFALO_HOST }),
          read: uncachedRead,
          optedOut,
        }),
      findAwards: async (query) =>
        searchArtsAwards(
          await loadArtsAwards(socrataClient(cityFetch(true)), uncachedRead),
          query,
          optedOut,
        ),
      findFilings: async (query) =>
        searchFilings(filings, query, optedOut, NOW),
    },
    projectCheck: {
      fetcher: async (input) =>
        String(input) === "https://tool.example/"
          ? new Response(
              "<html><head><title>Tool</title><meta name='description' content='A tool'></head></html>",
              { status: 200, headers: { "Content-Type": "text/html" } },
            )
          : new Response("", { status: 404 }),
      resolve: async (host) =>
        host === "inside.example" ? ["10.0.0.9"] : ["93.184.216.34"],
      certificateDaysLeft: async () => 40,
      now: () => NOW,
    },
    searchGaps: { read: async () => gaps },
    finds: finds(),
    ...over,
  });

const without = () =>
  up({
    organizationRepository: {
      ...repository,
      get: down,
      getBySlug: down,
      list: down,
    },
    federalFunding: { read: async () => null, today: () => "2026-12-06" },
    publicRecords: {
      lookUp: (query) =>
        readCityRecords(query, {
          buffalo: socrataClient(cityFetch(false), { host: BUFFALO_HOST }),
          read: uncachedRead,
          optedOut,
        }),
      findAwards: async (query) => searchArtsAwards(null, query, optedOut),
      findFilings: async () => null,
    },
    searchGaps: { read: down },
    finds: finds({ listed: down }),
  });

type Args = Record<string, string | number | boolean | string[]>;
const CALLS: readonly (readonly [string, readonly Args[]])[] = [
  [
    "find_organizations",
    [
      {},
      { query: "  TWO " },
      { limit: 1 },
      { limit: 1, cursor: "1" },
      { limit: 500 },
      { query: "nobody at all" },
      { cursor: "next" },
      { town: "Buffalo" },
    ],
  ],
  [
    "get_organization",
    [
      { idOrSlug: "one-organization" },
      { idOrSlug: "organization:two", activity: true, include: ["events"] },
      { idOrSlug: "nobody" },
      { idOrSlug: "nobody", activity: true },
      {},
      { idOrSlug: "one-organization", limit: 0 },
    ],
  ],
  [
    "find_funding_calls",
    [
      {},
      { wnyRecord: "all", limit: 1 },
      { query: "battery", status: "posted", closingBy: "2027-02-01" },
      { query: "nothing like this" },
      { buyers: true, by: "agency" },
      { buyers: true, query: "computer" },
      { closingBy: "soon" },
      { topic: "food" },
    ],
  ],
  [
    "look_up_city_records",
    [
      { address: "341 delawere avenue apt 2" },
      { trade: "restaurant", limit: 1 },
      { address: "1 Nowhere Blvd", trade: "juggler" },
      {},
      { address: "   " },
      { owner: "Doe" },
    ],
  ],
  [
    "search_arts_awards",
    [
      {},
      { query: "dance", county: "Erie" },
      { forArtists: true, sinceYear: 2024, limit: 1 },
      { query: "Jane Doe" },
      { county: "Kings" },
    ],
  ],
  [
    "search_business_filings",
    [
      { limit: 2 },
      { near: "Lockprt", kind: "liquor_license" },
      { query: "nothing like this" },
      { since: "2026-01-01", kind: "agency_project" },
      { kind: "deed" },
    ],
  ],
  [
    "check_project_address",
    [
      { address: "tool.example" },
      { address: "inside.example" },
      { address: "gone.example" },
      {},
      { address: "" },
    ],
  ],
  ["list_search_gaps", [{}, { kind: "event" }, { kind: "any" }, { kind: "x" }]],
  [
    "share_find",
    [
      { url: PAGE, kind: "funding", note: "Look at the deadline" },
      { url: "http://fund.example.org", kind: "funding" },
      { url: PAGE, kind: "person" },
      { kind: "event" },
    ],
  ],
];

async function connected<T>(
  server: ReturnType<typeof createPublicMcpServer>,
  ask: (client: Client) => Promise<T>,
): Promise<T> {
  const [mine, theirs] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "golden", version: "0.0.0" });
  await Promise.all([server.connect(theirs), client.connect(mine)]);
  try {
    return await ask(client);
  } finally {
    await client.close();
  }
}

const digest = (text: string) =>
  createHash("sha256").update(text).digest("hex").slice(0, 12);

const put = (client: Client, name: string, args: Args) =>
  client.callTool({ name, arguments: args });

async function answers() {
  const names = CALLS.map(([name]) => name);
  const told: Record<string, Awaited<ReturnType<typeof put>>> = {};
  const tools = await connected(up(), async (client) => {
    for (const [name, questions] of CALLS) {
      for (const question of questions) {
        told[`${name} ${JSON.stringify(question)}`] = await put(
          client,
          name,
          question,
        );
      }
    }
    return (await client.listTools()).tools.filter(({ name }) =>
      names.includes(name),
    );
  });
  await connected(without(), async (client) => {
    for (const [name, [question = {}]] of CALLS) {
      told[`${name}, source down`] = await put(client, name, question);
    }
  });
  for (const status of [429, 503]) {
    const limited = finds({ limit: async () => new Response("", { status }) });
    await connected(up({ finds: limited }), async (client) => {
      told[`share_find, ${status} for this caller`] = await put(
        client,
        "share_find",
        { url: PAGE, kind: "funding" },
      );
    });
  }
  const full = finds({
    limitAll: async () => new Response("", { status: 429 }),
  });
  await connected(up({ finds: full }), async (client) => {
    told["share_find, full today"] = await put(client, "share_find", {
      url: PAGE,
      kind: "funding",
    });
  });
  return { tools, told };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.stubGlobal("fetch", down);
  for (const gate of [
    "PUBLIC_RECORDS_NAMED_OPEN",
    "SEARCH_GAPS_OPEN",
    "BUFFALO_FINDS_ENABLED",
  ]) {
    vi.stubEnv(gate, "1");
  }
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("agents are told the same as before", async () => {
  const { tools, told } = await answers();
  expect(tools).toHaveLength(CALLS.length);
  expect({
    tools: Object.fromEntries(
      tools.map((tool) => [
        tool.name,
        {
          hints: Object.entries(tool.annotations ?? {})
            .flatMap(([hint, on]) => (on === true ? [hint] : []))
            .join(" "),
          takes: Object.keys(tool.inputSchema.properties ?? {}).join(" "),
          gives: Object.keys(tool.outputSchema?.properties ?? {}).join(" "),
          digest: digest(JSON.stringify(tool)),
        },
      ]),
    ),
    told: Object.fromEntries(
      Object.entries(told).map(([question, answer]) => [
        question,
        answer.isError === true
          ? answer.content
          : digest(JSON.stringify(answer)),
      ]),
    ),
  }).toMatchSnapshot();
});

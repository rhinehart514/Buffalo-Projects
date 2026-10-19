import { beforeEach, describe, expect, it, vi } from "vitest";

import { createSearchDemandBeaconHandler } from "./handler";

import { createDemandRecorder } from "@/demand/record";
import type { SearchDemandSignal } from "@/demand/contracts";
import type { PublicMapItem } from "@/map/types";

const CHROME =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";

const items: PublicMapItem[] = [
  {
    id: "job:nurse",
    kind: "job",
    title: "Registered nurse",
    organization: "Buffalo General",
    summary: "Care for patients.",
    locationLabel: "Buffalo",
    facts: ["Buffalo", "Full time"],
    sourceName: "Buffalo General",
    sourceUrl: "https://example.com/nurse",
    detailPath: "/jobs/nurse",
    image: null,
    markerImage: null,
    date: null,
    freshnessLabel: "Checked Oct 18",
    geometry: null,
  },
];

const admit = vi.fn(async () => true);
const tasks: Array<() => Promise<void>> = [];
const written: SearchDemandSignal[] = [];
// The real recorder with only Firestore and after() swapped out, so this test
// fails if any link between a board search and a stored signal breaks.
const record = createDemandRecorder({
  configured: () => true,
  schedule: (task) => {
    tasks.push(task);
  },
  write: async (signal) => {
    written.push(signal);
  },
  warn: vi.fn(),
});
const POST = createSearchDemandBeaconHandler({
  admit,
  getItems: () => items,
  record,
});

interface BeaconBody {
  query: string;
  layers?: string[];
  extra?: boolean;
}

function beacon(body: BeaconBody | string, headers: HeadersInit = {}) {
  return POST(
    new Request("https://buffaloprojects.com/api/map/search/demand", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "user-agent": CHROME,
        ...headers,
      },
      body: JSON.stringify(body),
    }),
  );
}

async function flush() {
  for (const task of tasks.splice(0)) {
    await task();
  }
}

beforeEach(() => {
  admit.mockClear();
  admit.mockResolvedValue(true);
  tasks.length = 0;
  written.length = 0;
});

describe("POST /api/map/search/demand", () => {
  it("records a typed board search as filter demand", async () => {
    const response = await beacon({ query: "nurse", layers: ["job"] });
    expect(response.status).toBe(204);
    await flush();
    expect(written).toHaveLength(1);
    expect(written[0]).toMatchObject({
      surface: "filter",
      mode: "local",
      layers: ["job"],
      terms: ["nurse"],
      resultCount: 1,
    });
    expect(written[0]?.zeroResultText).toBeUndefined();
  });

  it("keeps the redacted words of a board search that found nothing", async () => {
    await beacon({ query: "welding apprenticeship" });
    await flush();
    expect(written[0]).toMatchObject({
      surface: "filter",
      resultCount: 0,
      zeroResultText: "welding apprenticeship",
    });
  });

  it("answers 204 and records nothing for junk, one letter, over-budget visitors, or opt-outs", async () => {
    // A bare JSON string is valid JSON but not a search.
    expect((await beacon("nurse")).status).toBe(204);
    expect((await beacon({ query: "n" })).status).toBe(204);
    expect((await beacon({ query: "nurse", extra: true })).status).toBe(204);
    await beacon({ query: "nurse" }, { "Sec-GPC": "1" });
    await beacon({ query: "nurse" }, { "x-analytics-consent": "denied" });
    await beacon({ query: "nurse" }, { "user-agent": "Googlebot/2.1" });
    admit.mockResolvedValueOnce(false);
    expect((await beacon({ query: "nurse" })).status).toBe(204);
    await flush();
    expect(written).toHaveLength(0);
  });
});

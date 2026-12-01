import "@/test/pinJobsSnapshotClock";

import { describe, expect, it, vi } from "vitest";

import { buildDigests, hasContent } from "./digest";
import { deliverDigests } from "./deliver";
import { renderDigestEmail } from "./email";

import type { FirstSeenLedger } from "@/changes/firstSeen";
import type { Interest } from "@/interest/contracts";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { pinClockToJobsSnapshot } from "@/test/jobsSnapshotClock";

pinClockToJobsSnapshot();

const now = new Date();
const projection = getBuffaloNowProjection(
  now.toISOString().slice(0, 10),
  now.toISOString(),
);
const open = projection.data.jobs.find((job) => job.title.length > 3)!;
const LEDGER_AT = new Date(now.getTime() - 3_600_000).toISOString();
const ASKED = new Date(now.getTime() - 20 * 86_400_000).toISOString();
const LISTED = new Date(now.getTime() - 86_400_000).toISOString();

const ledger: FirstSeenLedger = {
  updatedAt: LEDGER_AT,
  jobs: { [open.id]: { firstSeenAt: LISTED, removedAt: null } },
  events: {},
  liveness: {},
};

/** "Tell me when it opens" on a closed role of the same employer and title. */
const closedRole: Interest = {
  uid: "ana",
  target: {
    kind: "job",
    id: "closed-role",
    organizationId: open.organizationId,
  },
  level: "notify",
  shared: false,
  note: "",
  label: `${open.title} at ${open.employer}`,
  href: "/jobs/closed-role",
  createdAt: ASKED,
  expiresAt: new Date(now.getTime() + 70 * 86_400_000).toISOString(),
};

const base = {
  subscribers: [],
  projection,
  savedEventAlerts: [],
  judge: null,
  interpret: null,
  ledger,
  now,
};

describe("notify interests in the digest", () => {
  it("builds one digest for a person with no alert settings (weekly default)", async () => {
    const { digests } = await buildDigests({
      ...base,
      interests: [closedRole],
    });
    expect(digests).toHaveLength(1);
    const [digest] = digests;
    expect(digest?.interestMatches.map((match) => match.id)).toEqual([open.id]);
    expect(digest?.interestMark?.sent).toEqual({
      "job:closed-role": [open.id],
    });
    expect(hasContent(digest!)).toBe(true);
  });

  it("waits out the weekly cadence, then does not repeat what it told", async () => {
    const told = new Map([
      [
        "ana",
        {
          sent: { "job:closed-role": [open.id] },
          checkedThrough: LEDGER_AT,
        },
      ],
    ]);
    const tooSoon = await buildDigests({
      ...base,
      interests: [closedRole],
      interestState: told,
    });
    expect(tooSoon.digests).toEqual([]);

    const weekLater = await buildDigests({
      ...base,
      interests: [closedRole],
      interestState: new Map([
        [
          "ana",
          { ...told.get("ana")!, checkedThrough: "2000-01-01T00:00:00.000Z" },
        ],
      ]),
    });
    expect(weekLater.digests[0]?.interestMatches).toEqual([]);
    expect(hasContent(weekLater.digests[0]!)).toBe(false);
  });

  it("sends nothing to someone who turned alerts off, or whose interest expired", async () => {
    const off = await buildDigests({
      ...base,
      interests: [closedRole],
      interestFrequency: new Map([["ana", "off"]]),
    });
    expect(off.digests).toEqual([]);
    const expired = await buildDigests({
      ...base,
      interests: [
        {
          ...closedRole,
          expiresAt: new Date(now.getTime() - 1000).toISOString(),
        },
      ],
    });
    expect(hasContent(expired.digests[0]!)).toBe(false);
  });

  it("renders the match with fixed copy and the unsubscribe link", async () => {
    const { digests } = await buildDigests({
      ...base,
      interests: [closedRole],
    });
    const email = renderDigestEmail(digests[0]!, {
      site: "https://example.test",
      unsubscribe: "https://example.test/u",
      manage: "https://example.test/m",
    });
    expect(email.subject).toBe("Something you asked to hear about is listed");
    expect(email.text).toContain("You asked to hear about these");
    expect(email.text).toContain(
      `https://example.test${open.detailPath}?utm_source=alerts&utm_medium=email&utm_campaign=digest`,
    );
    expect(email.text).toContain("you asked Buffalo Projects to tell you");
    expect(email.html).toContain("https://example.test/u");
  });

  it("emails only verified addresses and records what was told only after the send", async () => {
    const { digests } = await buildDigests({
      ...base,
      interests: [closedRole, { ...closedRole, uid: "bo" }],
    });
    const markNotified = vi.fn(async () => undefined);
    const send = vi.fn(async () => undefined);
    const report = await deliverDigests({
      digests,
      store: { markChecked: vi.fn(async () => undefined) },
      interests: { markNotified },
      // Only ana has a verified address.
      addresses: new Map([["ana", "ana@example.com"]]),
      site: "https://example.test",
      links: () => ({
        unsubscribe: "https://example.test/u",
        manage: "https://example.test/m",
      }),
      mailer: { send },
    });
    expect(report).toMatchObject({ sent: 1, noAddress: 1 });
    expect(send).toHaveBeenCalledTimes(1);
    expect(markNotified).toHaveBeenCalledTimes(1);
    expect(markNotified).toHaveBeenCalledWith("ana", expect.anything());
  });
});

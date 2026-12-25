import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { digestAudience } from "./audience";
import type { SavedSearch } from "./contracts";
import { deliverDigests } from "./deliver";
import type { Digest } from "./digest";
import type { Mailer } from "@/services/mailer";
import type { Subscriber } from "./store";
import {
  verifyEmailSubscriberToken,
  verifyUnsubscribeToken,
} from "./unsubscribeToken";

import { buildLocalSearchIntent } from "@/search/publicSearch";

const SITE = "https://buffaloprojects.com";
const AT = "2026-10-19T12:00:00.000Z";

const search: SavedSearch = {
  id: "s1",
  query: "nurse jobs",
  intent: buildLocalSearchIntent("nurse jobs"),
  mode: "local",
  layers: ["job"],
  createdAt: AT,
};

const subscriber = (uid: string): Subscriber => ({
  uid,
  preferences: {
    frequency: "daily",
    savedEventAlerts: false,
    checkedThrough: null,
    updatedAt: AT,
  },
  searches: [search],
  savedEventIds: [],
});

function stores() {
  const builders = {
    loadSubscribers: vi.fn(async () => [subscriber("builder1")]),
    recipients: vi.fn(
      async () => new Map([["builder1", "builder@example.com"]]),
    ),
    markChecked: vi.fn(async () => undefined),
    updateSearchIntent: vi.fn(async () => undefined),
  };
  const email = {
    loadSubscribers: vi.fn(async () => [subscriber("email:es_1")]),
    recipients: vi.fn(
      async () => new Map([["email:es_1", "reader@example.com"]]),
    ),
    markChecked: vi.fn(async () => undefined),
    updateSearchIntent: vi.fn(async () => undefined),
  };
  return { builders, email };
}

beforeEach(() => vi.stubEnv("UNSUBSCRIBE_SECRET", "test-secret"));
afterEach(() => vi.unstubAllEnvs());

describe("digestAudience", () => {
  it("includes Builders and confirmed email subscribers, routing each to its store", async () => {
    const { builders, email } = stores();
    const audience = digestAudience({
      builders,
      email,
      site: SITE,
      dryRun: false,
    });

    const subscribers = await audience.loadSubscribers(["event:x"]);
    expect(subscribers.map((item) => item.uid)).toEqual([
      "builder1",
      "email:es_1",
    ]);
    expect(builders.loadSubscribers).toHaveBeenCalledWith(["event:x"]);

    const addresses = await audience.recipients(["builder1", "email:es_1"]);
    expect(builders.recipients).toHaveBeenCalledWith(["builder1"]);
    expect(email.recipients).toHaveBeenCalledWith(["email:es_1"]);
    expect([...addresses.keys()]).toEqual(["builder1", "email:es_1"]);

    await audience.markChecked("email:es_1", AT);
    await audience.markChecked("builder1", AT);
    expect(email.markChecked).toHaveBeenCalledWith("es_1", AT);
    expect(builders.markChecked).toHaveBeenCalledWith("builder1", AT);

    await audience.updateSearchIntent("email:es_1", search);
    expect(email.updateSearchIntent).toHaveBeenCalledWith(
      "es_1",
      "s1",
      search.intent,
      "local",
    );
  });

  it("signs the right link for each kind of recipient", () => {
    const { builders, email } = stores();
    const audience = digestAudience({
      builders,
      email,
      site: SITE,
      dryRun: false,
    });
    const forEmail = audience.links("email:es_1");
    const emailToken = forEmail.unsubscribe.split("/").pop() ?? "";
    expect(verifyEmailSubscriberToken(emailToken)).toBe("es_1");
    expect(forEmail.manage).toBe(`${SITE}/api/alerts/manage/${emailToken}`);

    const forBuilder = audience.links("builder1");
    expect(
      verifyUnsubscribeToken(forBuilder.unsubscribe.split("/").pop() ?? ""),
    ).toBe("builder1");
    expect(forBuilder.manage).toBe(`${SITE}/app/settings#alerts`);
  });

  it("writes no live links in a dry run", () => {
    const { builders, email } = stores();
    vi.stubEnv("UNSUBSCRIBE_SECRET", "");
    const audience = digestAudience({
      builders,
      email,
      site: SITE,
      dryRun: true,
    });
    expect(audience.links("email:es_1")).toEqual({
      unsubscribe: `${SITE}/api/alerts/unsubscribe/dry-run`,
      manage: `${SITE}/api/alerts/manage/dry-run`,
    });
  });

  it("mails an email subscriber with one-click unsubscribe and their manage link", async () => {
    const { builders, email } = stores();
    const audience = digestAudience({
      builders,
      email,
      site: SITE,
      dryRun: false,
    });
    const digest: Digest = {
      uid: "email:es_1",
      searches: [
        {
          searchId: "s1",
          query: "nurse jobs",
          candidates: 1,
          judged: false,
          entries: [
            {
              kind: "job",
              title: "Nurse",
              organization: "Roswell",
              details: [],
              path: "/jobs/nurse",
              relevance: null,
            },
          ],
        },
      ],
      eventAlerts: [],
      interestMatches: [],
      interestMark: null,
      checkedThrough: AT,
    };
    const sent: Parameters<Mailer["send"]>[0][] = [];
    const report = await deliverDigests({
      digests: [digest],
      store: audience,
      addresses: await audience.recipients(["email:es_1"]),
      site: SITE,
      links: audience.links,
      mailer: { send: async (message) => void sent.push(message) },
    });
    expect(report.sent).toBe(1);
    const links = audience.links("email:es_1");
    expect(sent[0]).toMatchObject({
      to: "reader@example.com",
      headers: {
        "List-Unsubscribe": `<${links.unsubscribe}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    });
    expect(sent[0]?.text).toContain(links.manage);
    expect(email.markChecked).toHaveBeenCalledWith("es_1", AT);
  });
});

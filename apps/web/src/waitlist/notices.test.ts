// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import type { WaitlistEntry } from "./contracts";
import { ADMITTED_SUBJECT, JOINED_SUBJECT } from "./emails";
import {
  createWaitlistNotices,
  waitlistEmailsOn,
  type WaitlistEmailDependencies,
} from "./notices";
import {
  admitEntries,
  claimAdmittedNotice,
  joinWaitlist,
  undoAdmissions,
} from "./store";

import type { Mailer, OutgoingEmail } from "@/services/mailer";
import { createFirestoreFixture } from "@/test/firestoreFixture";
import { logger } from "@/utils/logger";

const SITE = "https://buffaloprojects.test";
const OPENED = "2026-11-18T05:00:00.000Z";

const entry = (overrides: Partial<WaitlistEntry> = {}): WaitlistEntry => ({
  id: "a".repeat(64),
  email: "maker@example.com",
  uid: "u1",
  joinedAt: "2026-11-19T00:00:00.000Z",
  source: "film",
  prior: null,
  makingLink: null,
  makingSentence: null,
  startingFresh: false,
  organization: null,
  projectAt: null,
  admittedAt: null,
  admittedBy: null,
  removedAt: null,
  updatedAt: "2026-11-19T00:00:00.000Z",
  ...overrides,
});

function harness(
  overrides: Partial<WaitlistEmailDependencies> = {},
  send: (email: OutgoingEmail) => Promise<void> = async () => undefined,
) {
  const sent: OutgoingEmail[] = [];
  const mailer: Mailer = {
    send: async (email) => {
      sent.push(email);
      await send(email);
    },
  };
  const mailerCalls = vi.fn(async () => mailer);
  const claims = new Set<string>();
  const notices = createWaitlistNotices({
    enabled: () => true,
    mailer: mailerCalls,
    site: () => SITE,
    leaveUrl: (id) => `${SITE}/beta/leave/${id}.sig`,
    claimAdmitted: async (id) => {
      if (claims.has(id)) {
        return false;
      }
      claims.add(id);
      return true;
    },
    ...overrides,
  });
  return { notices, sent, mailerCalls };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("waitlistEmailsOn", () => {
  it("is on only when WAITLIST_EMAILS is exactly 1", () => {
    expect(waitlistEmailsOn({ WAITLIST_EMAILS: "1" })).toBe(true);
    for (const value of [undefined, "", "0", "true", " 1", "1 ", "yes"]) {
      expect(waitlistEmailsOn({ WAITLIST_EMAILS: value })).toBe(false);
    }
  });

  it("reads the process environment by default", () => {
    vi.stubEnv("WAITLIST_EMAILS", "");
    expect(waitlistEmailsOn()).toBe(false);
    vi.stubEnv("WAITLIST_EMAILS", "1");
    expect(waitlistEmailsOn()).toBe(true);
  });
});

describe("waitlist notices", () => {
  it("sends nothing and says so in a debug line when the flag is off", async () => {
    const debug = vi.spyOn(logger, "debug").mockImplementation(() => undefined);
    const claimAdmitted = vi.fn(async () => true);
    const { notices, sent, mailerCalls } = harness({
      enabled: () => waitlistEmailsOn({}),
      claimAdmitted,
    });
    await notices.onJoined(entry());
    await notices.onAdmitted(entry());
    expect(sent).toEqual([]);
    expect(mailerCalls).not.toHaveBeenCalled();
    expect(claimAdmitted).not.toHaveBeenCalled();
    expect(debug).toHaveBeenCalledWith(
      "[waitlist] joined email not sent: WAITLIST_EMAILS is not 1",
    );
    expect(debug).toHaveBeenCalledWith(
      "[waitlist] admitted email not sent: WAITLIST_EMAILS is not 1",
    );
  });

  it("sends nothing when no mail provider is set up", async () => {
    const claimAdmitted = vi.fn(async () => true);
    const { notices } = harness({ mailer: async () => null, claimAdmitted });
    await notices.onJoined(entry());
    await notices.onAdmitted(entry());
    expect(claimAdmitted).not.toHaveBeenCalled();
  });

  it("sends the confirmation once to the person, with the beta, profile and leave links", async () => {
    const { notices, sent } = harness();
    await notices.onJoined(entry());
    expect(sent).toHaveLength(1);
    const [email] = sent;
    expect(email?.to).toBe("maker@example.com");
    expect(email?.subject).toBe(JOINED_SUBJECT);
    for (const link of [
      `${SITE}/beta`,
      `${SITE}/app`,
      `${SITE}/beta/leave/${"a".repeat(64)}.sig`,
    ]) {
      expect(email?.text).toContain(link);
      expect(email?.html).toContain(`href="${link}"`);
    }
  });

  it("sends the you're-in email with one link to the profile", async () => {
    const { notices, sent } = harness();
    await notices.onAdmitted(entry({ admittedAt: "2026-11-20T00:00:00.000Z" }));
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      to: "maker@example.com",
      subject: ADMITTED_SUBJECT,
    });
    expect(sent[0]?.html.match(/href="/gu)).toHaveLength(1);
    expect(sent[0]?.html).toContain(`href="${SITE}/app"`);
  });

  it("never throws when sending fails, and logs without the address", async () => {
    const error = vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const { notices } = harness({}, async () => {
      throw new Error("Resend returned 500");
    });
    await expect(notices.onJoined(entry())).resolves.toBeUndefined();
    await expect(notices.onAdmitted(entry())).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(error.mock.calls)).not.toContain("maker@example.com");
  });

  it("never throws when the leave link cannot be signed", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const { notices, sent } = harness({
      leaveUrl: () => {
        throw new Error("no secret");
      },
    });
    await expect(notices.onJoined(entry())).resolves.toBeUndefined();
    expect(sent).toEqual([]);
  });

  it("skips the you're-in email for an entry already marked as sent", async () => {
    const claimAdmitted = vi.fn(async () => true);
    const { notices, sent } = harness({ claimAdmitted });
    await notices.onAdmitted(
      entry({ noticeAdmittedAt: "2026-11-20T00:00:00.000Z" }),
    );
    expect(sent).toEqual([]);
    expect(claimAdmitted).not.toHaveBeenCalled();
  });
});

describe("waitlist notices through the store", () => {
  it("sends the you're-in email once, even when an admission is undone and made again", async () => {
    const { db } = createFirestoreFixture();
    const sent: OutgoingEmail[] = [];
    const notices = createWaitlistNotices({
      enabled: () => true,
      mailer: async () => ({
        send: async (email) => {
          sent.push(email);
        },
      }),
      site: () => SITE,
      leaveUrl: (id) => `${SITE}/beta/leave/${id}.sig`,
      claimAdmitted: (id) => claimAdmittedNotice(id, { db }),
    });
    const options = (now: string) => ({
      db,
      now: new Date(now),
      notices,
      openedAt: OPENED,
    });
    const { entry: joined } = await joinWaitlist(
      {
        uid: "u1",
        email: "maker@example.com",
        source: "film",
        createdAt: "2026-11-19T00:00:00.000Z",
      },
      options("2026-11-19T00:00:00.000Z"),
    );
    await admitEntries(
      [joined.id],
      "owner",
      options("2026-11-20T00:00:00.000Z"),
    );
    await undoAdmissions([joined.id], options("2026-11-20T01:00:00.000Z"));
    await admitEntries(
      [joined.id],
      "owner",
      options("2026-11-20T02:00:00.000Z"),
    );
    expect(sent.map((email) => email.subject)).toEqual([
      JOINED_SUBJECT,
      ADMITTED_SUBJECT,
    ]);
  });
});

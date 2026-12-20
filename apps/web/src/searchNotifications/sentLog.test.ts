import { type GoogleNotification } from "./notificationContract";
import {
  closeSync,
  existsSync,
  mkdtempSync,
  openSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  fileSentLog,
  lockSentLog,
  scheduleGoogleBatch,
  urlHash,
  type SentEntry,
} from "./sentLog";

const SITE = "https://buffaloprojects.com";
const NOW = new Date("2026-10-28T15:00:00Z");
const YESTERDAY = "2026-10-27T15:00:00Z";

function page(
  slug: string,
  type: GoogleNotification["type"] = "URL_UPDATED",
  reason: GoogleNotification["reason"] = "backlog",
): GoogleNotification {
  return { url: `${SITE}/jobs/${slug}`, type, reason, postedAt: "2026-10-20" };
}

function sent(
  slug: string,
  type: SentEntry["type"] = "URL_UPDATED",
  sentAt = YESTERDAY,
): SentEntry {
  return { url: `${SITE}/jobs/${slug}`, type, sentAt };
}

const ELIGIBLE = Array.from({ length: 30 }, (_, index) => page(`job-${index}`));

function schedule(
  changes: readonly GoogleNotification[],
  eligible: readonly GoogleNotification[],
  log: readonly SentEntry[],
  options: { limit: number; reserve: number },
  indexable: readonly string[] = eligible.map((item) => item.url),
) {
  return scheduleGoogleBatch(
    { changes, eligible, indexable: new Set(indexable), sent: log },
    { ...options, now: NOW },
  );
}

describe("scheduleGoogleBatch", () => {
  it("works through never-sent pages in URL-hash order", () => {
    const batch = schedule([], ELIGIBLE, [], { limit: 10, reserve: 3 });
    const hashes = batch.notifications.map((item) => urlHash(item.url));
    expect(batch.notifications).toHaveLength(10);
    expect(hashes).toEqual([...hashes].sort());
    expect(batch.backlogRemaining).toBe(20);
  });

  it("advances through the backlog on the next run instead of repeating it", () => {
    const first = schedule([], ELIGIBLE, [], { limit: 10, reserve: 3 });
    const log = first.notifications.map((item) => ({
      url: item.url,
      type: item.type,
      sentAt: YESTERDAY,
    }));
    const second = schedule([], ELIGIBLE, log, { limit: 10, reserve: 3 });
    const firstUrls = new Set(first.notifications.map((item) => item.url));
    expect(second.notifications.some((item) => firstUrls.has(item.url))).toBe(
      false,
    );
    expect(second.backlogRemaining).toBe(10);
  });

  it("counts earlier runs today against the daily quota", () => {
    const today = ["a", "b", "c", "d"].map((slug) =>
      sent(slug, "URL_UPDATED", "2026-10-28T14:00:00Z"),
    );
    const batch = schedule([], ELIGIBLE, today, { limit: 10, reserve: 3 });
    expect(batch.notifications).toHaveLength(6);
  });

  it("announces pages Google does not hold before re-sends, newest first", () => {
    const changes: GoogleNotification[] = [
      page("resend", "URL_UPDATED", "changed"),
      { ...page("older", "URL_UPDATED", "new"), postedAt: "2026-10-01" },
      { ...page("newer", "URL_UPDATED", "new"), postedAt: "2026-10-25" },
      page("reopened", "URL_UPDATED", "new"),
      page("closed", "URL_DELETED", "gone"),
    ];
    const batch = schedule(
      changes,
      [],
      [sent("resend"), sent("closed"), sent("reopened", "URL_DELETED")],
      { limit: 4, reserve: 4 },
      changes.map((item) => item.url),
    );
    expect(
      batch.notifications.map((item) => item.url.split("/").at(-1)),
    ).toEqual(["closed", "newer", "reopened", "older"]);
    expect(batch.deferred.map((item) => item.url.split("/").at(-1))).toEqual([
      "resend",
    ]);
  });

  it("does not resend a 'new' page Google already has", () => {
    const changes = [page("job-1", "URL_UPDATED", "new")];
    const batch = schedule(changes, ELIGIBLE, [sent("job-1")], {
      limit: 50,
      reserve: 3,
    });
    expect(batch.notifications.map((item) => item.url)).not.toContain(
      `${SITE}/jobs/job-1`,
    );
  });

  it("puts closed jobs and the day's new jobs ahead of the backlog, within the reserve", () => {
    const changes = [
      page("new-1", "URL_UPDATED", "new"),
      page("closed-1", "URL_DELETED", "gone"),
      page("new-2", "URL_UPDATED", "new"),
    ];
    const eligible = [...ELIGIBLE, page("new-1"), page("new-2")];
    const batch = schedule(changes, eligible, [sent("closed-1")], {
      limit: 5,
      reserve: 2,
    });
    expect(batch.notifications.slice(0, 2).map((item) => item.url)).toEqual([
      `${SITE}/jobs/closed-1`,
      `${SITE}/jobs/new-1`,
    ]);
    expect(
      batch.notifications.slice(2).every((item) => item.reason === "backlog"),
    ).toBe(true);
    // The deferred new job is not lost: it is still never-sent.
    expect(batch.deferred.map((item) => item.url)).toContain(
      `${SITE}/jobs/new-2`,
    );
  });

  it("deletes pages Google was told about that are no longer indexable, once", () => {
    const pending = schedule([], ELIGIBLE, [sent("gone-1")], {
      limit: 5,
      reserve: 2,
    });
    expect(pending.notifications[0]).toMatchObject({
      url: `${SITE}/jobs/gone-1`,
      type: "URL_DELETED",
    });
    const done = schedule(
      [],
      ELIGIBLE,
      [sent("gone-1"), sent("gone-1", "URL_DELETED")],
      { limit: 5, reserve: 2 },
    );
    expect(done.notifications.some((item) => item.type === "URL_DELETED")).toBe(
      false,
    );
  });

  it("never deletes a page that is still indexable without JobPosting data", () => {
    const batch = schedule(
      [],
      ELIGIBLE,
      [sent("lost-posting")],
      { limit: 5, reserve: 2 },
      [...ELIGIBLE.map((item) => item.url), `${SITE}/jobs/lost-posting`],
    );
    expect(
      batch.notifications.some((item) => item.type === "URL_DELETED"),
    ).toBe(false);
  });

  it("re-sends a page that came back after it was deleted", () => {
    const batch = schedule(
      [],
      [page("back")],
      [sent("back"), sent("back", "URL_DELETED")],
      { limit: 5, reserve: 2 },
    );
    expect(batch.notifications).toEqual([page("back")]);
  });

  it("never exceeds the limit", () => {
    const changes = Array.from({ length: 20 }, (_, index) =>
      page(`closed-${index}`, "URL_DELETED", "gone"),
    );
    const batch = schedule(changes, ELIGIBLE, [], { limit: 8, reserve: 3 });
    expect(batch.notifications).toHaveLength(8);
    expect(
      batch.notifications.filter((item) => item.type === "URL_DELETED"),
    ).toHaveLength(3);
  });
});

describe("fileSentLog", () => {
  it("appends entries and skips unreadable lines", () => {
    const path = join(
      mkdtempSync(join(tmpdir(), "sent-log-")),
      "state",
      "sent.jsonl",
    );
    const log = fileSentLog(path);
    expect(log.read()).toEqual([]);
    log.append([sent("a")]);
    writeFileSync(path, `${JSON.stringify(sent("a"))}\nnot json\n`, {
      flag: "w",
    });
    log.append([{ ...sent("b", "URL_DELETED"), reason: "gone" }]);
    expect(log.read()).toEqual([
      sent("a"),
      { ...sent("b", "URL_DELETED"), reason: "gone" },
    ]);
  });
});

describe("lockSentLog", () => {
  it("creates the log's directory and lets one run hold the lock", () => {
    const path = join(
      mkdtempSync(join(tmpdir(), "sent-lock-")),
      "state",
      "sent.jsonl",
    );
    const release = lockSentLog(path);
    expect(release).not.toBeNull();
    expect(existsSync(`${path}.lock`)).toBe(true);
    expect(lockSentLog(path)).toBeNull();
    release?.();
    expect(existsSync(`${path}.lock`)).toBe(false);
  });

  it("takes over a lock left by a run that died", () => {
    const path = join(mkdtempSync(join(tmpdir(), "sent-lock-")), "sent.jsonl");
    expect(lockSentLog(path)).not.toBeNull();
    expect(lockSentLog(path, Date.now() + 3 * 60 * 60 * 1000)).not.toBeNull();
  });

  it("stands down while another run is taking over a stale lock", () => {
    const path = join(mkdtempSync(join(tmpdir(), "sent-lock-")), "sent.jsonl");
    expect(lockSentLog(path)).not.toBeNull();
    closeSync(openSync(`${path}.lock.reclaim`, "w"));
    expect(lockSentLog(path, Date.now() + 3 * 60 * 60 * 1000)).toBeNull();
  });
});

describe("pending notification durability", () => {
  it("keeps unacknowledged engine work across store instances", () => {
    const path = join(
      mkdtempSync(join(tmpdir(), "pending-search-")),
      "sent.jsonl",
    );
    const first = fileSentLog(path);
    const notification = {
      url: "https://buffaloprojects.com/jobs/new",
      type: "URL_UPDATED" as const,
      reason: "changed" as const,
      postedAt: null,
    };
    first.stageGoogle?.([notification]);
    first.stageIndexNow?.([
      notification.url,
      "https://buffaloprojects.com/events/next",
    ]);
    const resumed = fileSentLog(path);
    expect(resumed.pendingGoogle?.()).toEqual([notification]);
    expect(resumed.pendingIndexNow?.()).toHaveLength(2);
    resumed.acknowledgeGoogle?.(notification.url);
    resumed.acknowledgeIndexNow?.([notification.url]);
    const afterAcceptance = fileSentLog(path);
    expect(afterAcceptance.pendingGoogle?.()).toEqual([]);
    expect(afterAcceptance.pendingIndexNow?.()).toEqual([
      "https://buffaloprojects.com/events/next",
    ]);
  });
});

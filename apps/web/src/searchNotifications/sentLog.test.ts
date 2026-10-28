import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import type { GoogleNotification } from "./plan";
import {
  fileSentLog,
  scheduleGoogleBatch,
  urlHash,
  type SentEntry,
} from "./sentLog";

const SITE = "https://buffaloprojects.com";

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
): SentEntry {
  return { url: `${SITE}/jobs/${slug}`, type, sentAt: "2026-10-27T12:00:00Z" };
}

const ELIGIBLE = Array.from({ length: 30 }, (_, index) => page(`job-${index}`));

describe("scheduleGoogleBatch", () => {
  it("works through never-sent pages in URL-hash order", () => {
    const batch = scheduleGoogleBatch([], ELIGIBLE, [], {
      limit: 10,
      reserve: 3,
    });
    const hashes = batch.notifications.map((item) => urlHash(item.url));
    expect(batch.notifications).toHaveLength(10);
    expect(hashes).toEqual([...hashes].sort());
    expect(batch.backlogRemaining).toBe(20);
  });

  it("advances through the backlog on the next run instead of repeating it", () => {
    const first = scheduleGoogleBatch([], ELIGIBLE, [], {
      limit: 10,
      reserve: 3,
    });
    const log = first.notifications.map((item) => ({
      url: item.url,
      type: item.type,
      sentAt: "2026-10-27T12:00:00Z",
    }));
    const second = scheduleGoogleBatch([], ELIGIBLE, log, {
      limit: 10,
      reserve: 3,
    });
    const firstUrls = new Set(first.notifications.map((item) => item.url));
    expect(second.notifications.some((item) => firstUrls.has(item.url))).toBe(
      false,
    );
    expect(second.backlogRemaining).toBe(10);
  });

  it("puts closed jobs and the day's new jobs ahead of the backlog, within the reserve", () => {
    const changes = [
      page("new-1", "URL_UPDATED", "new"),
      page("closed-1", "URL_DELETED", "gone"),
      page("new-2", "URL_UPDATED", "new"),
    ];
    const eligible = [...ELIGIBLE, page("new-1"), page("new-2")];
    const batch = scheduleGoogleBatch(changes, eligible, [sent("closed-1")], {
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

  it("deletes pages Google was told about that are gone, once", () => {
    const pending = scheduleGoogleBatch([], ELIGIBLE, [sent("gone-1")], {
      limit: 5,
      reserve: 2,
    });
    expect(pending.notifications[0]).toMatchObject({
      url: `${SITE}/jobs/gone-1`,
      type: "URL_DELETED",
    });
    const done = scheduleGoogleBatch(
      [],
      ELIGIBLE,
      [sent("gone-1"), sent("gone-1", "URL_DELETED")],
      { limit: 5, reserve: 2 },
    );
    expect(done.notifications.some((item) => item.type === "URL_DELETED")).toBe(
      false,
    );
  });

  it("re-sends a page that came back after it was deleted", () => {
    const batch = scheduleGoogleBatch(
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
    const batch = scheduleGoogleBatch(changes, ELIGIBLE, [], {
      limit: 8,
      reserve: 3,
    });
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
    log.append([sent("b", "URL_DELETED")]);
    expect(log.read()).toEqual([sent("a"), sent("b", "URL_DELETED")]);
  });
});

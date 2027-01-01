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

import { filePendingPages, lockPendingPages } from "./pendingPages";

describe("lockPendingPages", () => {
  it("creates the file's directory and lets one run hold the lock", () => {
    const path = join(
      mkdtempSync(join(tmpdir(), "sent-lock-")),
      "state",
      "sent.jsonl",
    );
    const release = lockPendingPages(path);
    expect(release).not.toBeNull();
    expect(existsSync(`${path}.lock`)).toBe(true);
    expect(lockPendingPages(path)).toBeNull();
    release?.();
    expect(existsSync(`${path}.lock`)).toBe(false);
  });

  it("takes over a lock left by a run that died", () => {
    const path = join(mkdtempSync(join(tmpdir(), "sent-lock-")), "sent.jsonl");
    expect(lockPendingPages(path)).not.toBeNull();
    expect(
      lockPendingPages(path, Date.now() + 3 * 60 * 60 * 1000),
    ).not.toBeNull();
  });

  it("stands down while another run is taking over a stale lock", () => {
    const path = join(mkdtempSync(join(tmpdir(), "sent-lock-")), "sent.jsonl");
    expect(lockPendingPages(path)).not.toBeNull();
    closeSync(openSync(`${path}.lock.reclaim`, "w"));
    expect(lockPendingPages(path, Date.now() + 3 * 60 * 60 * 1000)).toBeNull();
  });
});

describe("filePendingPages", () => {
  const A = "https://buffaloprojects.com/jobs/new";
  const B = "https://buffaloprojects.com/events/next";
  const freshPath = () =>
    join(mkdtempSync(join(tmpdir(), "pending-search-")), "pending.json");

  it("keeps what wasn't accepted for the next run", () => {
    const path = freshPath();
    filePendingPages(path).add([A, B]);
    filePendingPages(path).accepted([A]);
    expect(filePendingPages(path).read()).toEqual([B]);
  });

  it("reads the file it shared with Google's queue and drops that queue", () => {
    const path = freshPath();
    writeFileSync(
      path,
      JSON.stringify({ google: [{ url: A }], indexNow: [B] }),
    );
    filePendingPages(path).add([A]);
    expect(filePendingPages(path).read()).toEqual([B, A]);
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ensureOrganizationRecord,
  expireOrganizationRecordWindow,
  ORGANIZATION_RECORD_WINDOW_MS,
  resetOrganizationRecordSyncForTests,
} from "./organizationRecordSync";

afterEach(() => {
  resetOrganizationRecordSyncForTests();
  vi.restoreAllMocks();
});

describe("ensureOrganizationRecord", () => {
  it("loads once, then serves from memory for the window", async () => {
    const load = vi.fn(async () => undefined);
    const start = Date.now();
    await ensureOrganizationRecord(start, load);
    await ensureOrganizationRecord(start + 1_000, load);
    await ensureOrganizationRecord(
      start + ORGANIZATION_RECORD_WINDOW_MS - 1,
      load,
    );
    expect(load).toHaveBeenCalledTimes(1);
    await ensureOrganizationRecord(
      start + ORGANIZATION_RECORD_WINDOW_MS + 1_000,
      load,
    );
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("loads again at once after a save on this instance", async () => {
    const load = vi.fn(async () => undefined);
    const start = Date.now();
    await ensureOrganizationRecord(start, load);
    await ensureOrganizationRecord(start + 1_000, load);
    expect(load).toHaveBeenCalledTimes(1);
    expireOrganizationRecordWindow();
    await ensureOrganizationRecord(start + 2_000, load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("shares one load between requests that arrive together", async () => {
    let release: () => void = () => undefined;
    const load = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
    const first = ensureOrganizationRecord(0, load);
    const second = ensureOrganizationRecord(0, load);
    release();
    await Promise.all([first, second]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("keeps serving when a load fails, and tries again soon", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const load = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error("firestore down"))
      .mockResolvedValue(undefined);
    await expect(ensureOrganizationRecord(Date.now(), load)).resolves.toBe(
      undefined,
    );
    expect(load).toHaveBeenCalledTimes(1);
    await ensureOrganizationRecord(Date.now() + 11_000, load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("does nothing without Firestore, so local snapshots and tests read their sources", async () => {
    await expect(ensureOrganizationRecord()).resolves.toBeUndefined();
  });
});

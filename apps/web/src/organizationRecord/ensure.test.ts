import { afterEach, describe, expect, it, vi } from "vitest";

import {
  EMPTY_ORGANIZATION_RECORD_READ,
  ensureOrganizationRecord,
  expireOrganizationRecordWindow,
  ORGANIZATION_RECORD_WINDOW_MS,
  type OrganizationRecordRead,
  resetOrganizationRecordForTests,
} from "@/organizationRecord/said";

const RECORD: OrganizationRecordRead = {
  ...EMPTY_ORGANIZATION_RECORD_READ,
  readAt: "2026-11-10T15:00:00.000Z",
};

afterEach(() => {
  resetOrganizationRecordForTests();
  vi.restoreAllMocks();
});

describe("ensureOrganizationRecord", () => {
  it("loads once, then serves from memory for the window", async () => {
    const load = vi.fn(async () => RECORD);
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
    const load = vi.fn(async () => RECORD);
    const start = Date.now();
    await ensureOrganizationRecord(start, load);
    await ensureOrganizationRecord(start + 1_000, load);
    expect(load).toHaveBeenCalledTimes(1);
    expireOrganizationRecordWindow();
    await ensureOrganizationRecord(start + 2_000, load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("hands back the same object when the same read comes again", async () => {
    const start = Date.now();
    const first = await ensureOrganizationRecord(start, async () => RECORD);
    const again = await ensureOrganizationRecord(
      start + ORGANIZATION_RECORD_WINDOW_MS + 1_000,
      async () => ({ ...RECORD }),
    );
    expect(again).toBe(first);
  });

  it("shares one load between requests that arrive together", async () => {
    let release: (read: OrganizationRecordRead) => void = () => undefined;
    const load = vi.fn(
      () =>
        new Promise<OrganizationRecordRead>((resolve) => {
          release = resolve;
        }),
    );
    const first = ensureOrganizationRecord(0, load);
    const second = ensureOrganizationRecord(0, load);
    release(RECORD);
    expect(await Promise.all([first, second])).toEqual([RECORD, RECORD]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("keeps serving when a load fails, and tries again soon", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const load = vi
      .fn<() => Promise<OrganizationRecordRead>>()
      .mockRejectedValueOnce(new Error("firestore down"))
      .mockResolvedValue(RECORD);
    await expect(ensureOrganizationRecord(Date.now(), load)).resolves.toBe(
      EMPTY_ORGANIZATION_RECORD_READ,
    );
    expect(load).toHaveBeenCalledTimes(1);
    await expect(
      ensureOrganizationRecord(Date.now() + 11_000, load),
    ).resolves.toBe(RECORD);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("does nothing without Firestore, so local snapshots and tests read their sources", async () => {
    await expect(ensureOrganizationRecord()).resolves.toBe(
      EMPTY_ORGANIZATION_RECORD_READ,
    );
  });
});

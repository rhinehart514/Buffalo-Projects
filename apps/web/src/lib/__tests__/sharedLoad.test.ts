import { afterEach, describe, expect, it, vi } from "vitest";
import { createSharedLoads } from "../sharedLoad";

afterEach(() => vi.useRealTimers());

describe("createSharedLoads", () => {
  it("shares one load between concurrent callers", async () => {
    const shared = createSharedLoads<string>(1_000);
    const load = vi.fn(() => Promise.resolve("snapshot"));
    await expect(
      Promise.all([
        shared("organizations", load),
        shared("organizations", load),
      ]),
    ).resolves.toEqual(["snapshot", "snapshot"]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("starts a new load once the previous one settled", async () => {
    const shared = createSharedLoads<string>(1_000);
    const failing = vi.fn(() => Promise.reject(new Error("unavailable")));
    await expect(shared("organizations", failing)).rejects.toThrow(
      "unavailable",
    );
    const load = vi.fn(() => Promise.resolve("snapshot"));
    await expect(shared("organizations", load)).resolves.toBe("snapshot");
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("stops sharing a load that never settles", async () => {
    vi.useFakeTimers();
    const shared = createSharedLoads<string>(1_000);
    const stuck = vi.fn(() => new Promise<string>(() => undefined));
    void shared("organizations", stuck);
    void shared("organizations", stuck);
    expect(stuck).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1_000);
    const load = vi.fn(() => Promise.resolve("snapshot"));
    await expect(shared("organizations", load)).resolves.toBe("snapshot");
    expect(load).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});

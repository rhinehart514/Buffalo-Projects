import { afterEach, describe, expect, it, vi } from "vitest";
import { boundedRead } from "../boundedRead";

afterEach(() => vi.useRealTimers());

describe("boundedRead", () => {
  it("returns resolved values and clears the deadline", async () => {
    vi.useFakeTimers();
    await expect(boundedRead(Promise.resolve("record"), 100)).resolves.toEqual({
      status: "resolved",
      value: "record",
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("settles failures and clears the deadline", async () => {
    vi.useFakeTimers();
    await expect(
      boundedRead(Promise.reject(new Error("unavailable")), 100),
    ).resolves.toEqual({ status: "failed" });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps the timeout result and observes a late rejection", async () => {
    vi.useFakeTimers();
    let rejectRead!: (reason: Error) => void;
    const read = new Promise<never>((_, reject) => {
      rejectRead = reject;
    });
    const result = boundedRead(read, 100);
    await vi.advanceTimersByTimeAsync(100);
    await expect(result).resolves.toEqual({ status: "timed-out" });
    rejectRead(new Error("late failure"));
    await vi.runAllTimersAsync();
    await expect(result).resolves.toEqual({ status: "timed-out" });
    expect(vi.getTimerCount()).toBe(0);
  });
});

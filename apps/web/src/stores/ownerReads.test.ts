import { afterEach, describe, expect, it, vi } from "vitest";

import {
  forgetOwnerReads,
  peekOwnerRead,
  readOwner,
  readOwnerMany,
  sourceOf,
  writeOwner,
} from "./ownerReads";

afterEach(() => {
  forgetOwnerReads();
  vi.useRealTimers();
});

describe("the signed-in pages' shared cache", () => {
  it("reads once while a read is on its way, and holds the answer", async () => {
    const read = vi.fn(async () => "projects");
    await Promise.all([
      readOwner("ana", "projects", read),
      readOwner("ana", "projects", read),
    ]);
    expect(read).toHaveBeenCalledTimes(1);
    expect(peekOwnerRead("ana", "projects").value).toBe("projects");
  });

  it("skips a fresh entry unless forced, and reads a stale one again", async () => {
    vi.useFakeTimers();
    const read = vi.fn(async () => 1);
    await readOwner("ana", "k", read);
    await readOwner("ana", "k", read);
    expect(read).toHaveBeenCalledTimes(1);
    await readOwner("ana", "k", read, { force: true });
    expect(read).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(6_000);
    await readOwner("ana", "k", read);
    expect(read).toHaveBeenCalledTimes(3);
  });

  it("reads again after a change even when an older read is still on its way", async () => {
    let answer = (_: string) => {};
    const before = readOwner(
      "ana",
      "k",
      () => new Promise<string>((resolve) => (answer = resolve)),
    );
    const after = readOwner("ana", "k", async () => "with the change", {
      force: true,
    });
    answer("without it");
    await Promise.all([before, after]);
    expect(peekOwnerRead("ana", "k").value).toBe("with the change");
  });

  it("keeps the last good value when a read fails, with why", async () => {
    await readOwner("ana", "k", async () => "first");
    await readOwner(
      "ana",
      "k",
      async () => {
        throw new Error("Sign in again.");
      },
      { force: true },
    );
    const held = peekOwnerRead("ana", "k");
    expect(held.value).toBe("first");
    expect(held.error).toBe("Sign in again.");
  });

  it("never shows one person's entries to another", async () => {
    await readOwner("ana", "projects", async () => "ana's");
    expect(peekOwnerRead("bo", "projects").value).toBeUndefined();
    await readOwner("bo", "projects", async () => "bo's");
    expect(peekOwnerRead("ana", "projects").value).toBeUndefined();
    expect(peekOwnerRead(null, "projects").value).toBeUndefined();
  });

  it("drops a read that lands after someone else signed in", async () => {
    let finish: (value: string) => void = () => undefined;
    const slow = readOwner(
      "ana",
      "k",
      () => new Promise<string>((resolve) => (finish = resolve)),
    );
    writeOwner("bo", "other", 1);
    finish("ana's");
    await slow;
    expect(peekOwnerRead("ana", "k").value).toBeUndefined();
    expect(peekOwnerRead("bo", "k").value).toBeUndefined();
  });

  it("reads many keys in one request, only those not held, null when unanswered", async () => {
    const read = vi.fn(async (keys: readonly string[]) =>
      Object.fromEntries(
        keys
          .filter((key) => key !== "c")
          .map((key) => [key, key.toUpperCase()]),
      ),
    );
    await readOwnerMany("ana", ["a", "b"], read);
    await readOwnerMany("ana", ["a", "b", "c"], read);
    expect(read).toHaveBeenNthCalledWith(1, ["a", "b"]);
    expect(read).toHaveBeenNthCalledWith(2, ["c"]);
    expect(peekOwnerRead("ana", "a").value).toBe("A");
    expect(peekOwnerRead("ana", "c").value).toBeNull();
    expect(peekOwnerRead("ana", "c").at).toBeGreaterThan(0);
  });

  it("gives each injected source its own number", () => {
    const one = {};
    const two = {};
    expect(sourceOf(one)).toBe(sourceOf(one));
    expect(sourceOf(one)).not.toBe(sourceOf(two));
  });
});

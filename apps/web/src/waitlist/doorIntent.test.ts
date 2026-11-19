import { describe, expect, it, vi } from "vitest";

import type { WaitlistEntry } from "./contracts";
import {
  finishWaitlistDoor,
  waitlistDoor,
  waitlistDoorPayloadSchema,
} from "./doorIntent";

import { handlerFor, phraseFor } from "@/emailDoor/intents";

const context = { uid: "u1", email: "ana@example.org" };
const createdAt = () => Promise.resolve("2026-11-19T00:00:00.000Z");

function joined(value: boolean) {
  return vi.fn(() =>
    Promise.resolve({
      // SAFETY: the door reads only `joined`; the entry's shape is the store's concern.
      entry: {} as WaitlistEntry,
      joined: value,
    }),
  );
}

describe("joining the waitlist from the sign-in link", () => {
  it("joins whoever opened the link, from where they came, and says so once", async () => {
    const join = joined(true);
    expect(
      await finishWaitlistDoor(
        waitlistDoorPayloadSchema.parse({ source: "film" }),
        context,
        join,
        createdAt,
      ),
    ).toEqual({ said: "You're on the waitlist." });
    expect(join).toHaveBeenCalledWith({
      uid: "u1",
      email: "ana@example.org",
      source: "film",
      createdAt: "2026-11-19T00:00:00.000Z",
    });
    expect(
      await finishWaitlistDoor(
        { source: "direct" },
        context,
        joined(false),
        createdAt,
      ),
    ).toBeUndefined();
  });

  it("defaults to direct and refuses anything else in the payload", async () => {
    expect(waitlistDoorPayloadSchema.parse({})).toEqual({ source: "direct" });
    await expect(
      waitlistDoor({ source: "existing-account" }, context),
    ).rejects.toThrow();
    await expect(
      waitlistDoor({ source: "film", uid: "u2" }, context),
    ).rejects.toThrow();
  });

  it("is registered with the email door", () => {
    const intent = { kind: "waitlist", payload: { source: "film" } };
    expect(handlerFor(intent)).toBe(waitlistDoor);
    expect(phraseFor(intent)).toBe("join the waitlist");
  });
});

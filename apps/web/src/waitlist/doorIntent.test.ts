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

// SAFETY: the door reads nothing from an entry; its shape is the store's concern.
const entry = {} as WaitlistEntry;

function deps(joinedNow: boolean, codes: readonly string[] = [], open = false) {
  return {
    join: vi.fn(() => Promise.resolve({ entry, joined: joinedNow })),
    admit: vi.fn(() => Promise.resolve(entry)),
    createdAt,
    codes: () => codes,
    open: () => open,
  };
}

describe("joining the waitlist from the sign-in link", () => {
  it("joins whoever opened the link, from where they came, and says so once", async () => {
    const first = deps(true);
    expect(
      await finishWaitlistDoor(
        waitlistDoorPayloadSchema.parse({ source: "film" }),
        context,
        first,
      ),
    ).toEqual({ said: "You're on the waitlist." });
    expect(first.join).toHaveBeenCalledWith({
      uid: "u1",
      email: "ana@example.org",
      source: "film",
      createdAt: "2026-11-19T00:00:00.000Z",
    });
    expect(
      await finishWaitlistDoor({ source: "direct" }, context, deps(false)),
    ).toBeUndefined();
  });

  it("puts no one in a line once the beta is open", async () => {
    const door = deps(true, ["tuesday-1201"], true);
    for (const payload of [{ source: "film" }, { code: "nope" }]) {
      expect(
        await finishWaitlistDoor(
          waitlistDoorPayloadSchema.parse(payload),
          context,
          door,
        ),
      ).toEqual({ said: "You're in." });
    }
    expect(door.join).not.toHaveBeenCalled();
    expect(door.admit).not.toHaveBeenCalled();
  });

  it("lets someone in with a room code they typed before asking for the link", async () => {
    const door = deps(true, ["tuesday-1201"]);
    expect(
      await finishWaitlistDoor(
        waitlistDoorPayloadSchema.parse({ code: " Tuesday-1201 " }),
        context,
        door,
      ),
    ).toEqual({ said: "You're in." });
    expect(door.admit).toHaveBeenCalledWith(
      expect.objectContaining({ uid: "u1", source: "direct" }),
      "tuesday-1201",
    );
    expect(door.join).not.toHaveBeenCalled();
  });

  it("puts someone with a wrong code in the line and tells them", async () => {
    const door = deps(true, ["tuesday-1201"]);
    expect(
      await finishWaitlistDoor(
        { source: "direct", code: "nope" },
        context,
        door,
      ),
    ).toEqual({
      said: "That code didn't work, so you're on the waitlist instead.",
    });
    expect(door.admit).not.toHaveBeenCalled();
    expect(door.join).toHaveBeenCalled();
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

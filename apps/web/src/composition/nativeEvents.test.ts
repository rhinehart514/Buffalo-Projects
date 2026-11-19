import { describe, expect, it } from "vitest";

import { nativeEventFor, type NativeEventReads } from "./nativeEvents";

const START = "2026-11-24T23:00:00.000Z";
const END = "2026-11-25T01:00:00.000Z";
const ORGANIZATION_LINEUP = {
  host: { kind: "organization" as const, organizationId: "org-1" },
  slotMinutes: 3,
  startsAt: Date.parse(START),
  endsAt: null,
};

function reads(overrides: Partial<NativeEventReads>): NativeEventReads {
  return {
    indexed: async () => null,
    personHost: async () => null,
    ...overrides,
  };
}

describe("a native event", () => {
  it("is nothing the index doesn't list, even an approved request", async () => {
    let asked = false;
    expect(
      await nativeEventFor(
        "hosted-abc",
        reads({
          personHost: async () => {
            asked = true;
            return null;
          },
        }),
      ),
    ).toBeNull();
    expect(asked).toBe(false);
  });

  it("is a Team's posting with a lineup", async () => {
    expect(
      await nativeEventFor(
        "posted-night",
        reads({
          indexed: async () => ({
            name: "Build night",
            host: "Buffalo Projects",
            lineup: ORGANIZATION_LINEUP,
          }),
        }),
      ),
    ).toEqual({
      name: "Build night",
      host: "Buffalo Projects",
      lineup: ORGANIZATION_LINEUP,
    });
  });

  it("is a person's approved event with a lineup, hosted by that person", async () => {
    const result = await nativeEventFor(
      "hosted-abc",
      reads({
        indexed: async () => ({
          name: "Hack night",
          host: "Dana",
          lineup: null,
        }),
        personHost: async () => ({
          uid: "uid-dana",
          lineup: { slotMinutes: 5, startsAt: START, endsAt: END },
        }),
      }),
    );
    expect(result).toEqual({
      name: "Hack night",
      host: "Dana",
      lineup: {
        host: { kind: "person", uid: "uid-dana" },
        slotMinutes: 5,
        startsAt: Date.parse(START),
        endsAt: Date.parse(END),
      },
    });
  });

  it("is not native when the listed event takes no lineup", async () => {
    const listed = reads({
      indexed: async () => ({ name: "Talk", host: "Dana", lineup: null }),
    });
    expect(await nativeEventFor("hosted-abc", listed)).toBeNull();
    expect(
      await nativeEventFor("hosted-abc", {
        ...listed,
        personHost: async () => ({ uid: "uid-dana", lineup: null }),
      }),
    ).toBeNull();
  });

  it("refuses a start it can't read and leaves an unreadable end open", async () => {
    const listed = reads({
      indexed: async () => ({ name: "Talk", host: "Dana", lineup: null }),
    });
    expect(
      await nativeEventFor("hosted-abc", {
        ...listed,
        personHost: async () => ({
          uid: "uid-dana",
          lineup: { slotMinutes: 3, startsAt: "soon", endsAt: null },
        }),
      }),
    ).toBeNull();
    const open = await nativeEventFor("hosted-abc", {
      ...listed,
      personHost: async () => ({
        uid: "uid-dana",
        lineup: { slotMinutes: 3, startsAt: START, endsAt: "late" },
      }),
    });
    expect(open?.lineup.endsAt).toBeNull();
  });
});

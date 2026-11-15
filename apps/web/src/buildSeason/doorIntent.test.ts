import { describe, expect, it, vi } from "vitest";

import {
  buildSeasonDoor,
  buildSeasonDoorPayloadSchema,
  finishBuildSeasonDoor,
} from "./doorIntent";
import type { BuildSeasonSignup } from "./signup";

const context = { uid: "ana", email: "Ana@Example.com" };

function saver() {
  const calls: BuildSeasonSignup[] = [];
  return {
    calls,
    save: vi.fn((signup: BuildSeasonSignup) => {
      calls.push(signup);
      return Promise.resolve({ created: calls.length === 1 });
    }),
  };
}

describe("build season door intent", () => {
  it("records the list sign-up for the address that opened the link", async () => {
    const { calls, save } = saver();
    const result = await finishBuildSeasonDoor(
      buildSeasonDoorPayloadSchema.parse({ role: "builder" }),
      context,
      save,
    );
    expect(calls).toEqual([{ email: "ana@example.com", role: "builder" }]);
    expect(result.said).toMatch(/on the list/u);
  });

  it("records one piece and when to hear about it", async () => {
    const { calls, save } = saver();
    const result = await finishBuildSeasonDoor(
      buildSeasonDoorPayloadSchema.parse({
        role: "organization",
        notify: { piece: "jobs", when: "live" },
      }),
      context,
      save,
    );
    expect(calls[0]).toMatchObject({
      role: "organization",
      notify: { piece: "jobs", when: "live" },
    });
    expect(result.said).toMatch(/Every WNY job/u);
  });

  it("can run twice: the store keeps the first record, so the result is the same", async () => {
    const { save } = saver();
    const first = await finishBuildSeasonDoor(
      { role: "builder" },
      context,
      save,
    );
    const second = await finishBuildSeasonDoor(
      { role: "builder" },
      context,
      save,
    );
    expect(second).toEqual(first);
  });

  it("refuses an unknown piece or extra fields before saving anything", async () => {
    await expect(
      buildSeasonDoor(
        { role: "builder", notify: { piece: "nope", when: "live" } },
        context,
      ),
    ).rejects.toThrow();
    await expect(
      buildSeasonDoor({ role: "builder", extra: 1 }, context),
    ).rejects.toThrow();
  });
});

import { beforeEach, expect, it } from "vitest";

import {
  handoffsKey,
  heldReadings,
  readHandoffs,
  readingsKey,
  type HandoffsRead,
} from "./ownerData";

import {
  forgetOwnerReads,
  peekOwnerRead,
  readOwner,
} from "@/stores/ownerReads";

/** Readings told apart only by when their sources were read. */
const readingsAt = (checkedAt: string) => ({ checkedAt });

const land = (
  projectId: string,
  value: ReturnType<typeof readingsAt>,
  since?: string,
) =>
  readOwner("ada", readingsKey(projectId, since), () => Promise.resolve(value));
const fail = (projectId: string) =>
  readOwner("ada", readingsKey(projectId), () =>
    Promise.reject(new Error("No.")),
  );

beforeEach(() => forgetOwnerReads());

it("shows a project's plain readings until the ones since the last look land", async () => {
  expect(heldReadings("ada", ["one"])).toEqual({ status: "loading" });

  const plain = readingsAt("2026-12-24");
  await land("one", plain);
  expect(heldReadings("ada", ["one"], "2026-12-23")).toEqual({
    status: "ready",
    value: { one: plain },
  });

  const marked = readingsAt("2026-12-25");
  await land("one", marked, "2026-12-23");
  expect(heldReadings("ada", ["one"], "2026-12-23")).toEqual({
    status: "ready",
    value: { one: marked },
  });
});

it("says readings failed only when there are none to show", async () => {
  await fail("one");
  expect(heldReadings("ada", ["one"])).toEqual({ status: "failed" });

  const two = readingsAt("2026-12-25");
  await land("two", two);
  expect(heldReadings("ada", ["one", "two"])).toEqual({
    status: "ready",
    value: { two },
  });
});

it("keeps the last handoffs on screen when asking again fails", async () => {
  const last: HandoffsRead = {
    handoffs: [],
    canHandTo: [],
    closers: [],
    people: {},
  };
  const key = handoffsKey("a/b", "open");
  await readOwner("ada", key, () => Promise.resolve(last));

  // Nobody is signed in here, so the ask is refused before it is sent.
  await readHandoffs("ada", "a/b", "open");
  expect(peekOwnerRead<HandoffsRead>("ada", key)).toMatchObject({
    value: last,
    error: expect.any(String),
  });
});

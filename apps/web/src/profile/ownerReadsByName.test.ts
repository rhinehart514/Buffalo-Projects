import { beforeEach, expect, it } from "vitest";

import { handoffsKey, readHandoffs, type HandoffsRead } from "./ownerData";

import {
  forgetOwnerReads,
  peekOwnerRead,
  readOwner,
} from "@/stores/ownerReads";

beforeEach(() => forgetOwnerReads());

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

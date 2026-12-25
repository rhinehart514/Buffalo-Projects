import { describe, expect, it } from "vitest";

import {
  createDoorCompleteHandler,
  type DoorCompleteDependencies,
} from "./complete";
import type { DoorIntent } from "./contracts";
import type { DoorRequest } from "./store";

const DOOR = "A".repeat(24);
const request = (
  intent: DoorIntent = { kind: "account", payload: null },
): DoorRequest => ({
  id: DOOR,
  email: "a@b.co",
  intent,
  returnTo: "/jobs/1",
  createdAt: new Date(),
  expiresAt: new Date(),
  consumedByUid: null,
});

function setup(over: Partial<DoorCompleteDependencies> = {}) {
  const calls = { ensured: 0, released: 0, finished: 0 };
  const deps: DoorCompleteDependencies = {
    intents: new Map([
      ["account", { finish: async () => undefined, phrase: null }],
    ]),
    verify: async () => ({
      uid: "u1",
      email: "a@b.co",
      emailVerified: true,
      isAdmin: false,
    }),
    limit: async () => null,
    store: {
      claim: async () => ({ kind: "consumed", request: request() }),
      release: async () => void (calls.released += 1),
      finish: async () => void (calls.finished += 1),
    },
    ensureAccount: async () => {
      calls.ensured += 1;
      return true;
    },
    now: () => new Date(),
    ...over,
  };
  const post = (body: { door: string } = { door: DOOR }) =>
    createDoorCompleteHandler(deps)(
      new Request("https://x.test/api/auth/door/complete", {
        method: "POST",
        headers: { authorization: "Bearer t" },
        body: JSON.stringify(body),
      }),
    );
  return { post, calls };
}

describe("POST /api/auth/door/complete", () => {
  it("makes the account and returns where to land", async () => {
    const { post, calls } = setup();
    const response = await post();
    expect(await response.json()).toEqual({
      status: "done",
      returnTo: "/jobs/1",
      said: null,
    });
    expect(calls.ensured).toBe(1);
    // The used link loses its address and answers once it worked.
    expect(calls.finished).toBe(1);
    expect(calls.released).toBe(0);
  });

  it("runs the intent's handler and returns its line", async () => {
    const { post } = setup({
      intents: new Map([
        [
          "said",
          {
            finish: async () => ({ said: "Asked Kaleida Health." }),
            phrase: null,
          },
        ],
      ]),
      store: {
        claim: async () => ({
          kind: "consumed",
          request: request({ kind: "said", payload: {} }),
        }),
        release: async () => undefined,
        finish: async () => undefined,
      },
    });
    expect(await (await post()).json()).toMatchObject({
      said: "Asked Kaleida Health.",
    });
  });

  it("does not repeat the intent when the same person reloads", async () => {
    const { post, calls } = setup({
      store: {
        claim: async () => ({ kind: "again", request: request() }),
        release: async () => undefined,
        finish: async () => undefined,
      },
    });
    expect(await (await post()).json()).toMatchObject({
      status: "done",
      said: null,
    });
    expect(calls.ensured).toBe(0);
  });

  it("answers expired for a link that is gone, used by someone else, or malformed", async () => {
    const gone = setup({
      store: {
        claim: async () => ({ kind: "gone" }),
        release: async () => undefined,
        finish: async () => undefined,
      },
    });
    expect((await gone.post()).status).toBe(410);
    expect((await setup().post({ door: "x" })).status).toBe(410);
  });

  it("needs a verified address", async () => {
    const unverified = setup({
      verify: async () => ({
        uid: "u1",
        email: "a@b.co",
        emailVerified: false,
        isAdmin: false,
      }),
    });
    expect((await unverified.post()).status).toBe(401);
    expect((await setup({ verify: async () => null }).post()).status).toBe(401);
  });

  it("reopens the link when the account or intent fails", async () => {
    const { post, calls } = setup({ ensureAccount: async () => false });
    expect((await post()).status).toBe(500);
    expect(calls.released).toBe(1);
  });
});

// @vitest-environment node
import "@/test/pinJobsSnapshotClock";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { saveToList } from "./capability";
import { empty } from "./model/engine";
import { readMine, savedThings, saveMine } from "./saved";
import { savedStateSchema } from "./savedContract";

import { openKernel } from "@/capabilities/all";
import type { ActorGrant } from "@/kernel/who";
import { personGrant } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";
import {
  installAdminDb,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";
import { createFirestoreFixture } from "@/test/firestoreFixture";
import { signedInMcp } from "@/test/signedInMcp";

const claude: ActorGrant = {
  actor: { kind: "agent", keyId: "k1", holderId: "ana", label: "Claude" },
  principalId: "ana",
  scopes: ["read", "record"],
  projectIds: null,
};
const CANDLES = "I make candles in Tonawanda";

let fixture = createFirestoreFixture();
beforeEach(() => {
  vi.stubEnv("WHOLE_APP_OPEN", "1");
  fixture = createFirestoreFixture();
  fixture.seed("builders/ana", { status: "active" });
  fixture.seed("builders/uid-test", { status: "active" });
  installAdminDb(fixture.db);
});
afterEach(() => {
  vi.unstubAllEnvs();
  restoreAdminNetworkFixture();
});

const save = async (
  input: z.input<typeof saveToList.input>,
  who: ActorGrant | null = claude,
) => (await openKernel({ who }).call(saveToList, input)).output;
const onSite = async () =>
  (await readMine(fixture.db, personGrant("ana"))).state;

describe("an agent adding to its person's list", () => {
  it("puts it where they see it when they sign in, marked as the agent's", async () => {
    const { did, thing } = await save({ said: CANDLES });
    expect(did).toBe("added");
    expect(thing).toMatchObject({ said: CANDLES, for: "sell", have: [] });
    const state = await onSite();
    expect(state?.things).toHaveLength(1);
    expect(state?.log).toEqual([
      { t: thing.id, at: "2026-10-23", what: "Claude added this for you" },
    ]);
    expect(await savedThings(adminDb, "ana")).toMatchObject([
      { id: thing.id, said: CANDLES },
    ]);
  });

  it("adds the same words once, however they are typed", async () => {
    await save({ said: CANDLES });
    expect((await save({ said: "i make candles, in tonawanda." })).did).toBe(
      "already",
    );
    const mine = await readMine(fixture.db, personGrant("ana"));
    expect(mine.state?.things).toHaveLength(1);
    expect(mine.revision).toBe(1);
  });

  it("changes one it names, keeps what they had, and says what it changed", async () => {
    const { thing } = await save({ said: "a soil sensor for tomato farms" });
    const next = await save({
      id: thing.id,
      have: ["It works on a bench"],
      stuck: "finding a farm to try it",
    });
    expect(next).toMatchObject({
      did: "changed",
      thing: {
        said: "a soil sensor for tomato farms",
        have: ["It works on the bench"],
        stuck: "finding a farm to try it",
      },
    });
    const words = await save({ id: thing.id, said: "a soil sensor for vines" });
    expect(words.thing.have).toEqual(["It works on the bench"]);
    expect((await onSite())?.log.map(({ what }) => what)).toEqual([
      "Claude added this for you",
      "Claude ticked It works on a bench",
      "Claude wrote what you’re stuck on: finding a farm to try it",
      "Claude changed your words from “a soil sensor for tomato farms”",
    ]);
  });

  it("never gives a number they used before to something new", async () => {
    await saveMine(
      fixture.db,
      "ana",
      {
        from: 0,
        state: savedStateSchema.parse({
          ...empty(),
          log: [{ t: "t4", at: "2026-10-01", what: "Started here" }],
        }),
      },
      new Date(),
    );
    expect((await save({ said: CANDLES })).thing.id).toBe("t5");
  });

  it("tries again on the newer list when a window saved first", async () => {
    const { db } = fixture;
    const run = db.runTransaction.bind(db);
    let raced = false;
    installAdminDb({
      ...db,
      runTransaction: async (work: Parameters<typeof run>[0]) => {
        if (!raced) {
          raced = true;
          await saveMine(
            db,
            "ana",
            {
              from: 0,
              state: savedStateSchema.parse({ ...empty(), me: { a: "b" } }),
            },
            new Date(),
          );
        }
        return run(work);
      },
    });
    await save({ said: CANDLES });
    expect(await onSite()).toMatchObject({
      me: { a: "b" },
      things: [{ said: CANDLES }],
    });
  });

  it.each([
    ["nobody", null, "Sign in"],
    [
      "a key that only reads",
      { ...claude, scopes: ["read" as const] },
      "record",
    ],
    [
      "a key that reaches some projects",
      { ...claude, projectIds: ["p1"] },
      "some projects only",
    ],
  ])("refuses %s", async (_, who, why) => {
    await expect(save({ said: CANDLES }, who)).rejects.toThrow(why);
    expect(await onSite()).toBeNull();
  });

  it.each([
    ["nothing said", {}, "Send said"],
    ["one that isn't there", { id: "t9", stuck: "x" }, "nothing on their list"],
    ["a part it doesn't have", { said: CANDLES, have: ["wings"] }, "There is"],
  ])("says what would work for %s", async (_, input, why) => {
    await expect(save(input)).rejects.toThrow(why);
    expect(await onSite()).toBeNull();
  });

  it("is nowhere while the new app is shut, and refuses who it isn't open to", async () => {
    vi.stubEnv("WHOLE_APP_OPEN", "builder-somebody");
    await expect(save({ said: CANDLES })).rejects.toThrow("isn't open to them");
    vi.stubEnv("WHOLE_APP_OPEN", "");
    expect(openKernel().get("save_to_list")).toBeNull();
  });
});

describe("over /mcp", () => {
  const ask = async (method: string, params = {}) => {
    const response = await signedInMcp(
      new Request("https://buffaloprojects.com/mcp", {
        method: "POST",
        headers: {
          Accept: "application/json, text/event-stream",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      }),
    );
    return z.object({ result: z.looseObject({}) }).parse(await response.json())
      .result;
  };
  const call = (args: { said: string; preview?: boolean; color?: string }) =>
    ask("tools/call", { name: "buffalo.save_to_list", arguments: args });
  const listed = async () => JSON.stringify(await ask("tools/list"));

  it("is listed only for somebody the list is open to", async () => {
    expect(await listed()).toContain("buffalo.save_to_list");
    vi.stubEnv("WHOLE_APP_OPEN", "builder-somebody");
    expect(await listed()).not.toContain("buffalo.save_to_list");
  });

  it("shows a preview without writing, then writes", async () => {
    const shown = await call({ said: CANDLES, preview: true });
    expect(JSON.stringify(shown)).toContain("Only your person");
    expect(await savedThings(adminDb, "uid-test")).toEqual([]);
    expect(await call({ said: CANDLES, color: "red" })).toMatchObject({
      isError: true,
    });
    expect(await call({ said: CANDLES })).toMatchObject({
      structuredContent: { did: "added", thing: { said: CANDLES } },
    });
    expect(await savedThings(adminDb, "uid-test")).toHaveLength(1);
  });
});

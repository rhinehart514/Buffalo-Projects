import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const now = new Date("2026-11-09T18:00:00Z");
const temp = async (fn) => {
  const dir = await mkdtemp(join(tmpdir(), "pulse-test-"));
  try {
    await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
};
import { RequestRuntime } from "./runtime.mjs";
import { PILOT_CHANNEL } from "./slack.mjs";
const payload = (id) => ({
  event_id: id,
  event: { ts: "123.456", user: "pilot-user", text: "tech events this week" },
});
test("runtime posts searching first, updates that message, and suppresses duplicates across restart", async () =>
  temp(async (dir) => {
    const sent = [],
      edits = [];
    const slack = {
      post: async (draft) => {
        sent.push(draft);
        return { ts: "456.789" };
      },
      update: async (ts, draft) => {
        edits.push({ ts, draft });
      },
    };
    const runtime = new RequestRuntime(dir, slack, {
      now: () => +now,
      events: async (criteria) => {
        assert.equal(sent.length, 1);
        return { channel: PILOT_CHANNEL, text: "Results", criteria };
      },
    });
    await runtime.init();
    await runtime.accept(payload("EvTest"));
    await runtime.queue;
    assert.match(sent[0].text, /Searching/);
    assert.equal(edits[0].draft.text, "Results");
    assert.equal(edits[0].ts, "456.789");
    const restart = new RequestRuntime(dir, slack, { now: () => +now });
    await restart.init();
    assert.equal(await restart.accept(payload("EvTest")), false);
    assert.equal(sent.length, 1);
  }));
test("runtime turns a failed source operation into a visible retry message without a second post", async () =>
  temp(async (dir) => {
    const edits = [];
    let posts = 0;
    const slack = {
      post: async () => {
        posts++;
        return { ts: "456.789" };
      },
      update: async (_ts, draft) => edits.push(draft.text),
    };
    const runtime = new RequestRuntime(dir, slack, {
      now: () => +now,
      events: async () => {
        throw Error("source failed");
      },
    });
    await runtime.init();
    await runtime.accept(payload("EvFail"));
    await runtime.queue;
    assert.equal(posts, 1);
    assert.match(edits[0], /could not finish/);
  }));

test("similarity is resolved after searching feedback and raw reference text is never journaled", async () =>
  temp(async (dir) => {
    const posted = [],
      edits = [];
    const slack = {
      post: async (draft) => {
        posted.push(draft);
        return { ts: "456.789" };
      },
      update: async (_ts, draft) => edits.push(draft),
    };
    const criteria = {
      topic: "networking",
      from: "2026-11-09",
      to: "2026-11-15",
    };
    const runtime = new RequestRuntime(dir, slack, {
      now: () => +now,
      resolve: async (text) => {
        assert.equal(posted.length, 1);
        assert.match(text, /oepn/);
        return { criteria };
      },
      events: async (value) => {
        assert.deepEqual(value, criteria);
        return { channel: PILOT_CHANNEL, text: "Public alternatives" };
      },
    });
    await runtime.init();
    await runtime.accept({
      event_id: "EvReference",
      event: {
        ts: "123.456",
        user: "pilot-user",
        text: "stuff that is similar to oepn coffee club?",
      },
    });
    await runtime.queue;
    assert.equal(edits[0].text, "Public alternatives");
    const journal = await (
      await import("node:fs/promises")
    ).readFile(join(dir, "requests.json"), "utf8");
    assert.ok(!journal.includes("oepn"));
  }));

import { test } from "node:test";
import assert from "node:assert/strict";
import { vote, tally, createPulseHandler } from "./pulse.mjs";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createActionRouter } from "../actions.mjs";
import { pulse, needsEyes, rescue } from "./drafts.mjs";
test("second click replaces one answer and aggregate omits identities", () => {
  const input = {
    period: "2026-11",
    question: "stage",
    user: "U1",
    answer: "Exploring ideas",
  };
  const state = vote(vote({}, input), {
    ...input,
    answer: "Already serving customers",
  });
  assert.deepEqual(
    tally(state, input.period)[0].answers.map((a) => a.count),
    [0, 0, 1],
  );
  assert.ok(!JSON.stringify(tally(state, input.period)).includes("U1"));
});
test("rescue uses counts and exact 24 hour boundary", () => {
  const post = {
    ts: "1.2",
    user: "U1",
    replyCount: 0,
    postedAt: "2026-11-01T00:00:00Z",
  };
  assert.equal(
    needsEyes([post], Date.parse(post.postedAt) + 86400000).length,
    1,
  );
  assert.equal(rescue([{ ...post, replyCount: 1 }]), null);
  assert.equal(
    needsEyes([post], Date.parse(post.postedAt) + 86399999).length,
    0,
  );
});
test("pulse action ids are unique and pilot target retained", () => {
  const result = pulse("2026-11");
  const ids = result.blocks
    .flatMap((b) => b.elements ?? [])
    .map((e) => e.action_id);
  assert.equal(new Set(ids).size, 9);
  assert.equal(result.channel, "C0CG7D4HQEM");
});
test("a poll click through the router saves one private vote and rejects a closed month", async () => {
  const file = join(await mkdtemp(join(tmpdir(), "bp-pulse-")), "pulse.json");
  const handler = createPulseHandler({
    stateFile: () => file,
    now: () => Date.parse("2026-11-10T15:00:00Z"),
  });
  const replies = [];
  const context = (user) => ({
    payload: { user: { id: user }, response_url: "https://hooks.slack.com/x" },
    slack: { respond: async (url, body) => replies.push(body) },
    after: () => {},
  });
  const click = (period, value, user = "U1") =>
    createActionRouter([handler])(
      {
        type: "block_actions",
        actions: [{ action_id: `pulse:${period}:stage:0`, value }],
      },
      context(user),
    );
  await click("2026-11", "Exploring ideas");
  await click("2026-11", "Already serving customers");
  await click("2026-10", "Exploring ideas", "U2");
  const state = JSON.parse(await readFile(file, "utf8"));
  assert.deepEqual(state["2026-11"].stage, { U1: "Already serving customers" });
  assert.equal(state["2026-10"], undefined);
  assert.deepEqual(
    replies.map((r) => r.response_type),
    ["ephemeral", "ephemeral", "ephemeral"],
  );
  assert.match(replies[2].text, /closed/);
});

import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FeedbackJournal, summarizeFeedback } from "./feedback.mjs";
import { createActionRouter } from "./actions.mjs";
import { RequestRuntime } from "./runtime.mjs";
import { PILOT_CHANNEL, PILOT_TEAM, PILOT_APP } from "./access.mjs";
import { withFeedback } from "./presentation.mjs";

const now = new Date("2026-11-09T18:00:00Z");
const PILOT_USER = "U08C009FWK1";
const temp = async (fn) => {
  const dir = await mkdtemp(join(tmpdir(), "slack-feedback-"));
  try {
    await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
};

const setup = async (dir, options = {}) => {
  const log = { posts: [], updates: [], views: [], responses: [] };
  const slack = {
    post: async (draft) => {
      log.posts.push(draft);
      return { ts: "456.789" };
    },
    update: async (ts, draft) => log.updates.push({ ts, draft }),
    respond: async (url, body) => log.responses.push({ url, body }),
    openView: async (trigger, view) => log.views.push({ trigger, view }),
  };
  const feedback = await new FeedbackJournal(dir, { now: () => +now }).init();
  const runtime = new RequestRuntime(dir, slack, {
    now: () => +now,
    feedback,
    jobs: async () => ({
      channel: PILOT_CHANNEL,
      text: "Jobs answer",
      blocks: [
        { type: "section", text: { type: "mrkdwn", text: "Jobs answer" } },
      ],
    }),
    ...options,
  });
  await runtime.init();
  return { runtime, slack, log, feedback };
};
const ask = (runtime, id, text, user = PILOT_USER) =>
  runtime.accept({
    event_id: id,
    event: {
      type: "app_mention",
      ts: "123.456",
      channel: PILOT_CHANNEL,
      user,
      text,
    },
  });
const click = (actionId, requestId, message, user = PILOT_USER) => ({
  type: "block_actions",
  team: { id: PILOT_TEAM },
  api_app_id: PILOT_APP,
  user: { id: user },
  trigger_id: "trigger.1",
  container: {
    type: "message",
    channel_id: PILOT_CHANNEL,
    message_ts: "456.789",
  },
  message: { ts: "456.789", text: message.text, blocks: message.blocks },
  actions: [{ action_id: actionId, value: requestId }],
});

test("every answer ends with Helpful / Not helpful buttons keyed to the journaled request", async () =>
  temp(async (dir) => {
    const { runtime, log } = await setup(dir);
    await ask(runtime, "EvJobs", "remote design jobs");
    await runtime.queue;
    const blocks = log.updates[0].draft.blocks;
    const actions = blocks.at(-1);
    assert.equal(actions.type, "actions");
    assert.deepEqual(
      actions.elements.map((button) => [
        button.action_id,
        button.text.text,
        button.value,
      ]),
      [
        ["feedback:helpful", "Helpful", "EvJobs"],
        ["feedback:not_helpful", "Not helpful", "EvJobs"],
      ],
    );
  }));

test("a click records one vote per person per answer, a second click changes it, and the buttons become a thank-you", async () =>
  temp(async (dir) => {
    const { runtime, log, feedback } = await setup(dir);
    await ask(runtime, "EvJobs", "remote design jobs");
    await runtime.queue;
    const answer = log.updates[0].draft;
    await runtime.act(click("feedback:helpful", "EvJobs", answer));
    await Promise.all(runtime.background);
    const replaced = log.updates.at(-1).draft;
    assert.equal(replaced.channel, PILOT_CHANNEL);
    assert.ok(
      !replaced.blocks.some((block) => block.type === "actions"),
      "buttons removed",
    );
    assert.match(
      replaced.blocks.at(-1).elements[0].text,
      /Thanks, marked helpful/,
    );
    assert.equal(
      replaced.blocks[0].text.text,
      "Jobs answer",
      "the answer itself stays",
    );
    await runtime.act(click("feedback:not_helpful", "EvJobs", answer));
    assert.equal(log.views.length, 1, "Not helpful opens the note modal");
    assert.equal(log.views[0].view.private_metadata, "EvJobs");
    assert.equal(feedback.items.length, 1);
    assert.equal(feedback.items[0].rating, "not_helpful");
    assert.equal(feedback.items[0].kind, "jobs");
    assert.deepEqual(feedback.items[0].criteria, {
      workMode: "remote",
      role: "design",
    });
    assert.equal(
      feedback.items[0].request,
      undefined,
      "no raw request text without permission",
    );
    await runtime.act(click("feedback:helpful", "EvJobs", answer, "ULTREDPJ8"));
    assert.equal(feedback.items.length, 2, "another person's vote is separate");
  }));

test("the modal note attaches to the vote; feedback keeps the structured search, never the message text", async () =>
  temp(async (dir) => {
    const { runtime, feedback } = await setup(dir);
    await ask(runtime, "EvJobs", "remote design jobs");
    await runtime.queue;
    await runtime.act({
      type: "view_submission",
      team: { id: PILOT_TEAM },
      api_app_id: PILOT_APP,
      user: { id: PILOT_USER },
      view: {
        callback_id: "feedback:comment",
        private_metadata: "EvJobs",
        state: {
          values: {
            comment: {
              text: { value: "  Wanted product design, not graphic.  " },
            },
          },
        },
      },
    });
    assert.equal(
      feedback.items[0].comment,
      "Wanted product design, not graphic.",
    );
    assert.equal(feedback.items[0].rating, "not_helpful");
    assert.equal(feedback.items[0].request, undefined);
    assert.equal(feedback.items[0].kind, "jobs");
    const saved = JSON.parse(
      await readFile(join(dir, "feedback.json"), "utf8"),
    );
    assert.equal(saved.length, 1);
  }));

test("feedback: notes from a mention, DM or slash command are saved without searching", async () =>
  temp(async (dir) => {
    const { runtime, log, feedback } = await setup(dir, {
      jobs: async () => assert.fail("no search"),
    });
    await ask(
      runtime,
      "EvNote",
      "<@UBOT> feedback: please add bootcamp listings",
    );
    await runtime.queue;
    assert.match(log.posts[0].text, /saved for the Buffalo Projects team/);
    assert.equal(feedback.items[0].comment, "please add bootcamp listings");
    assert.equal(feedback.items[0].rating, null);
    await ask(runtime, "EvEmpty", "feedback");
    await runtime.queue;
    await runtime.saves;
    assert.match(log.posts[1].text, /Add a note after feedback/);
  }));

test("the summary counts ratings by request kind and lists notes newest first", () => {
  const text = summarizeFeedback([
    { at: "2026-11-09T10:00:00Z", user: "U1", kind: "jobs", rating: "helpful" },
    {
      at: "2026-11-09T11:00:00Z",
      user: "U2",
      kind: "jobs",
      rating: "not_helpful",
      comment: "older note",
      criteria: { workMode: "remote" },
    },
    {
      at: "2026-11-09T12:00:00Z",
      user: "U3",
      kind: "general",
      rating: null,
      comment: "newer note",
    },
    {
      at: "2026-11-09T09:00:00Z",
      user: "U4",
      kind: "events",
      rating: "helpful",
    },
  ]);
  assert.match(text, /4 items · 2 helpful · 1 not helpful · 1 notes/);
  assert.match(text, /jobs +helpful +1 +not helpful +1/);
  assert.ok(text.indexOf("newer note") < text.indexOf("older note"));
  assert.match(text, /"workMode":"remote"/);
});

test("the action router dispatches by prefix and refuses overlapping prefixes", async () => {
  const seen = [];
  const route = createActionRouter([
    { prefix: "pulse:", handle: async (action) => seen.push(action.action_id) },
  ]);
  assert.equal(
    await route(
      {
        type: "block_actions",
        actions: [{ action_id: "pulse:vote" }, { action_id: "other:x" }],
      },
      {},
    ),
    true,
  );
  assert.equal(
    await route(
      { type: "view_submission", view: { callback_id: "pulse:poll" } },
      {},
    ),
    true,
  );
  assert.equal(
    await route(
      { type: "block_actions", actions: [{ action_id: "other:x" }] },
      {},
    ),
    false,
  );
  assert.deepEqual(seen, ["pulse:vote", "pulse:poll"]);
  assert.throws(
    () => createActionRouter([{ prefix: "a:" }, { prefix: "a:" }]),
    /overlap/,
  );
  assert.throws(
    () => createActionRouter([{ prefix: "nocolon" }]),
    /end in ':'/,
  );
});

test("feedback buttons replace rather than duplicate when an answer is re-rendered", () => {
  const twice = withFeedback(withFeedback({ text: "x", blocks: [] }, "A"), "A");
  assert.equal(
    twice.blocks.filter((block) => block.type === "actions").length,
    1,
  );
});

import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  DEFAULT_ACCESS,
  PILOT_APP,
  PILOT_CHANNEL,
  PILOT_TEAM,
  parseAccess,
  loadAccess,
} from "./access.mjs";
import {
  admission,
  commandPermitted,
  dispatch,
  interactionPermitted,
} from "./bot.mjs";
import { PrivateSlack } from "./slack.mjs";
import { RequestRuntime } from "./runtime.mjs";
import { routeRequest } from "./route.mjs";
import { linkTarget, readPreview } from "./unfurl.mjs";
const { Response, URL } = globalThis;

const PILOT_USER = "U08C009FWK1";
const now = new Date("2026-11-09T18:00:00Z");
const temp = async (fn) => {
  const dir = await mkdtemp(join(tmpdir(), "slack-surfaces-"));
  try {
    await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
};
const envelope = (event) => ({
  team_id: PILOT_TEAM,
  api_app_id: PILOT_APP,
  event_id: "Ev" + Math.random().toString(36).slice(2),
  event,
});
const on = (overrides) => parseAccess(overrides);

test("access defaults are the private pilot and the file is strict", async () => {
  assert.deepEqual(
    { ...DEFAULT_ACCESS, channels: [...DEFAULT_ACCESS.channels] },
    {
      channels: [],
      directMessages: false,
      slashCommand: false,
      slashVisibility: "ephemeral",
      allMembers: false,
      welcome: false,
      home: false,
      unfurl: false,
      feedback: true,
    },
  );
  assert.throws(
    () => parseAccess({ everyone: true }),
    /Unknown access setting/,
  );
  assert.throws(() => parseAccess({ allMembers: "yes" }), /true or false/);
  assert.throws(() => parseAccess({ channels: ["general"] }), /channel IDs/);
  assert.deepEqual(parseAccess({ channels: ["C0123456"] }).channels, [
    "C0123456",
  ]);
  await temp(async (dir) => {
    const { writeFile } = await import("node:fs/promises");
    const path = join(dir, "access.json");
    assert.equal((await loadAccess(path)).access, DEFAULT_ACCESS);
    await writeFile(path, '{"allMembers": "everyone"}');
    const broken = await loadAccess(path);
    assert.equal(
      broken.access,
      DEFAULT_ACCESS,
      "an invalid file fails closed to the pilot",
    );
    assert.ok(broken.error);
  });
});

test("every widening surface is refused by default and admitted only by its switch", () => {
  const dm = envelope({
    type: "message",
    channel_type: "im",
    channel: "D0123456",
    user: PILOT_USER,
    text: "jobs",
    ts: "1.2",
  });
  const home = envelope({
    type: "app_home_opened",
    tab: "home",
    user: PILOT_USER,
  });
  const join_ = envelope({
    type: "team_join",
    user: { id: "U0NEWPERSON", team_id: PILOT_TEAM },
  });
  const link = envelope({
    type: "link_shared",
    channel: PILOT_CHANNEL,
    user: PILOT_USER,
    message_ts: "1.2",
    links: [],
  });
  const elsewhere = envelope({
    type: "app_mention",
    channel: "C0OTHER12",
    user: PILOT_USER,
    ts: "1.2",
    text: "hi",
  });
  const stranger = envelope({
    type: "app_mention",
    channel: PILOT_CHANNEL,
    user: "U0STRANGER",
    ts: "1.2",
    text: "hi",
  });
  for (const payload of [dm, home, join_, link, elsewhere, stranger])
    assert.equal(admission(payload), null);
  assert.equal(admission(dm, on({ directMessages: true })), "request");
  assert.equal(admission(home, on({ home: true })), "home");
  assert.equal(admission(join_, on({ welcome: true })), "welcome");
  assert.equal(admission(link, on({ unfurl: true })), "unfurl");
  assert.equal(
    admission(elsewhere, on({ channels: ["C0OTHER12"] })),
    "request",
  );
  assert.equal(admission(stranger, on({ allMembers: true })), "request");
  // Subtypes (edits, bot messages) and other workspaces never pass.
  assert.equal(
    admission(
      { ...dm, event: { ...dm.event, subtype: "message_changed" } },
      on({ directMessages: true }),
    ),
    null,
  );
  assert.equal(
    admission({ ...dm, team_id: "T0OTHER" }, on({ directMessages: true })),
    null,
  );
  assert.equal(
    admission(
      {
        ...join_,
        event: {
          ...join_.event,
          user: { id: "U0BOT1234", is_bot: true, team_id: PILOT_TEAM },
        },
      },
      on({ welcome: true }),
    ),
    null,
  );
});

const command = {
  team_id: PILOT_TEAM,
  api_app_id: PILOT_APP,
  command: "/buffalo",
  user_id: PILOT_USER,
  channel_id: "C0ANYWHERE",
  text: "remote design jobs",
  trigger_id: "trig.1",
  response_url: "https://hooks.slack.com/commands/T/1/abc",
};

test("the slash command and interactions follow the same admission", () => {
  assert.equal(commandPermitted(command), false);
  assert.equal(commandPermitted(command, on({ slashCommand: true })), true);
  assert.equal(
    commandPermitted(
      { ...command, user_id: "U0STRANGER" },
      on({ slashCommand: true }),
    ),
    false,
  );
  assert.equal(
    commandPermitted(
      { ...command, response_url: "https://evil.example/x" },
      on({ slashCommand: true }),
    ),
    false,
  );
  assert.equal(
    commandPermitted(
      command,
      on({ slashCommand: true, slashVisibility: "in_channel" }),
    ),
    false,
    "public replies only in admitted channels",
  );
  const click = {
    type: "block_actions",
    team: { id: PILOT_TEAM },
    api_app_id: PILOT_APP,
    user: { id: PILOT_USER },
    container: { channel_id: PILOT_CHANNEL, is_ephemeral: false },
    actions: [],
  };
  assert.equal(interactionPermitted(click), true);
  assert.equal(
    interactionPermitted({ ...click, user: { id: "U0STRANGER" } }),
    false,
  );
  assert.equal(
    interactionPermitted({ ...click, container: { channel_id: "C0OTHER12" } }),
    false,
  );
});

test("the sender refuses unadmitted conversations before any network call", async () => {
  const calls = [];
  const fetcher = async (url) => {
    calls.push(new URL(url).pathname.split("/").at(-1));
    throw new Error("network must not be reached");
  };
  const slack = new PrivateSlack("test", fetcher);
  await assert.rejects(
    slack.post({ channel: "C0OTHER12", text: "x" }),
    /Outside pilot/,
  );
  await assert.rejects(
    slack.post({ channel: "D0123456", text: "x" }),
    /Outside pilot/,
  );
  await assert.rejects(
    slack.respond("https://evil.example/hook", {}),
    /Unexpected response URL/,
  );
  await assert.rejects(slack.publishHome(PILOT_USER, {}), /not enabled/);
  await assert.rejects(slack.welcome("U0NEWPERSON", { text: "hi" }), /off/);
  assert.deepEqual(calls, []);
});

test("a configured channel and an admitted DM are re-checked live before writing", async () => {
  const calls = [];
  const info = {
    C0OTHER12: { is_member: true, is_archived: false },
    D0123456: { is_im: true, user: PILOT_USER },
    D0STRANGE: { is_im: true, user: "U0STRANGER" },
  };
  const fetcher = async (url, options) => {
    const parsed = new URL(url);
    const method = parsed.pathname.split("/").at(-1);
    calls.push(method);
    if (method === "auth.test")
      return Response.json({
        ok: true,
        team_id: PILOT_TEAM,
        bot_id: "B1",
        user_id: "UBOT",
      });
    if (method === "conversations.info")
      return Response.json({
        ok: true,
        channel: info[parsed.searchParams.get("channel")],
      });
    return Response.json({
      ok: true,
      ts: "9.9",
      channel: JSON.parse(options.body).channel,
    });
  };
  const slack = new PrivateSlack(
    "test",
    fetcher,
    on({ channels: ["C0OTHER12"], directMessages: true }),
  );
  await slack.post({ channel: "C0OTHER12", text: "x" });
  await slack.post({ channel: "D0123456", text: "x" });
  await assert.rejects(
    slack.post({ channel: "D0STRANGE", text: "x" }),
    /admitted person/,
  );
  assert.equal(
    calls.filter((method) => method === "chat.postMessage").length,
    2,
  );
});

test("routing picks one source, clarifies when a message names several, and keeps thread context", () => {
  assert.equal(routeRequest("<@U1> tech events this week").kind, "events");
  assert.equal(routeRequest("remote design jobs").kind, "jobs");
  assert.equal(
    routeRequest("accelerators for an early-stage startup").kind,
    "resources",
  );
  assert.equal(routeRequest("startup networking events").kind, "events");
  assert.equal(routeRequest("jobs or grants for founders").kind, "clarify");
  assert.equal(routeRequest("only hybrid ones", "jobs").kind, "jobs");
  assert.equal(routeRequest("help").kind, "help");
  assert.deepEqual(routeRequest("feedback: jobs were stale"), {
    kind: "feedback",
    note: "jobs were stale",
  });
});

const fakeSlack = () => {
  const log = { posts: [], updates: [], responses: [] };
  return {
    log,
    post: async (draft) => {
      log.posts.push(draft);
      return { ts: "456.789" };
    },
    update: async (ts, draft) => log.updates.push({ ts, draft }),
    respond: async (url, body) => log.responses.push({ url, body }),
  };
};

test("job questions use the jobs reader in the same searching-then-update lifecycle", async () =>
  temp(async (dir) => {
    const slack = fakeSlack();
    const runtime = new RequestRuntime(dir, slack, {
      now: () => +now,
      jobs: async (criteria) => {
        assert.deepEqual(criteria, { workMode: "remote", role: "design" });
        return { channel: PILOT_CHANNEL, text: "Jobs answer", blocks: [] };
      },
      events: async () => assert.fail("events must not be searched"),
    });
    await runtime.init();
    await runtime.accept(
      envelope({
        type: "app_mention",
        ts: "123.456",
        user: PILOT_USER,
        channel: PILOT_CHANNEL,
        text: "remote design jobs",
      }),
    );
    await runtime.queue;
    assert.match(slack.log.posts[0].text, /Searching Buffalo Projects jobs/);
    assert.equal(slack.log.updates[0].draft.text, "Jobs answer");
    assert.equal(slack.log.updates[0].draft.thread_ts, "123.456");
    const journal = await readFile(join(dir, "requests.json"), "utf8");
    assert.ok(
      !journal.includes("remote design jobs"),
      "raw text is never journaled",
    );
    assert.match(journal, /"kind":"jobs"/);
  }));

test("a message naming two sources gets one clarifying question and no search", async () =>
  temp(async (dir) => {
    const slack = fakeSlack();
    const runtime = new RequestRuntime(dir, slack, {
      now: () => +now,
      jobs: async () => assert.fail("no search"),
      resources: async () => assert.fail("no search"),
    });
    await runtime.init();
    await runtime.accept(
      envelope({
        type: "app_mention",
        ts: "1.1",
        user: PILOT_USER,
        channel: PILOT_CHANNEL,
        text: "jobs or grants for founders",
      }),
    );
    await runtime.queue;
    assert.match(slack.log.posts[0].text, /events or jobs/);
    assert.equal(slack.log.updates.length, 0);
  }));

test("DMs answer in the conversation and slash commands answer privately through the response URL", async () =>
  temp(async (dir) => {
    const slack = fakeSlack();
    const runtime = new RequestRuntime(dir, slack, {
      now: () => +now,
      access: on({ directMessages: true, slashCommand: true }),
      resources: async () => ({
        channel: PILOT_CHANNEL,
        text: "Programs",
        blocks: [],
      }),
      jobs: async () => ({ channel: PILOT_CHANNEL, text: "Jobs", blocks: [] }),
    });
    await runtime.init();
    await runtime.accept(
      envelope({
        type: "message",
        channel_type: "im",
        channel: "D0123456",
        ts: "5.5",
        user: PILOT_USER,
        text: "grants for a small business",
      }),
    );
    await runtime.queue;
    assert.equal(slack.log.posts[0].channel, "D0123456");
    assert.equal(slack.log.posts[0].thread_ts, undefined);
    assert.equal(slack.log.updates[0].draft.channel, "D0123456");
    await dispatch(
      { type: "slash_commands", payload: command },
      runtime,
      on({ slashCommand: true }),
    );
    await runtime.queue;
    assert.equal(slack.log.responses.length, 2);
    assert.equal(slack.log.responses[0].body.response_type, "ephemeral");
    assert.match(slack.log.responses[0].body.text, /Searching/);
    assert.equal(slack.log.responses[1].body.replace_original, true);
    assert.equal(slack.log.responses[1].body.text, "Jobs");
    assert.equal(
      await dispatch(
        { type: "slash_commands", payload: command },
        runtime,
        on({ slashCommand: true }),
      ),
      false,
      "slash retries are deduplicated",
    );
  }));

test("home, welcome and link previews run only through their own sender checks", async () =>
  temp(async (dir) => {
    const calls = [];
    const slack = {
      publishHome: async (user, view) => calls.push(["home", user, view.type]),
      welcome: async (user, draft) => calls.push(["welcome", user, draft.text]),
      unfurl: async (target, unfurls) =>
        calls.push(["unfurl", target, Object.keys(unfurls)]),
    };
    const runtime = new RequestRuntime(dir, slack, {
      now: () => +now,
      home: async () => ({ type: "home", blocks: [] }),
      preview: async (target) => ({
        blocks: [
          { type: "section", text: { type: "plain_text", text: target.label } },
        ],
      }),
    });
    await runtime.init();
    assert.equal(await runtime.home(PILOT_USER), true);
    assert.equal(
      await runtime.home(PILOT_USER),
      false,
      "home is published at most once a minute",
    );
    const joined = envelope({
      type: "team_join",
      user: { id: "U0NEWPERSON", team_id: PILOT_TEAM },
    });
    assert.equal(await runtime.welcome(joined), true);
    assert.equal(
      await runtime.welcome(joined),
      false,
      "one welcome per join event",
    );
    const shared = envelope({
      type: "link_shared",
      channel: PILOT_CHANNEL,
      user: PILOT_USER,
      message_ts: "7.7",
      links: [
        { url: "https://buffaloprojects.com/jobs/acme-designer-abc123" },
        { url: "https://buffaloprojects.com/b/someone" },
        { url: "https://evil.example/jobs/x" },
      ],
    });
    assert.equal(await runtime.unfurl(shared), true);
    await Promise.all(runtime.background);
    assert.deepEqual(calls[0], ["home", PILOT_USER, "home"]);
    assert.equal(calls[1][0], "welcome");
    assert.match(calls[1][2], /What are you trying to do\?/);
    assert.deepEqual(calls[2], [
      "unfurl",
      { channel: PILOT_CHANNEL, ts: "7.7" },
      ["https://buffaloprojects.com/jobs/acme-designer-abc123"],
    ]);
  }));

test("link previews only cover public record pages and read only their published metadata", async () => {
  assert.equal(
    linkTarget("https://buffaloprojects.com/b/jacob"),
    null,
    "people's profiles are not previewed",
  );
  assert.equal(linkTarget("http://buffaloprojects.com/jobs/x"), null);
  assert.equal(
    linkTarget("https://buffaloprojects.com.evil.test/jobs/x"),
    null,
  );
  assert.deepEqual(
    linkTarget(
      "https://www.buffaloprojects.com/events/pitch-night?utm_source=x#top",
    ),
    {
      url: "https://www.buffaloprojects.com/events/pitch-night",
      label: "Event",
    },
  );
  const page = `<html><head><title>Fallback</title><meta property="og:title" content="Designer &amp; Builder"><meta property="og:description" content="Acme · Remote"><meta property="og:image" content="http://insecure.example/i.png"></head></html>`;
  const preview = await readPreview(
    linkTarget("https://buffaloprojects.com/jobs/designer-abc"),
    async () => new Response(page),
  );
  assert.equal(preview.title, "Designer & Builder");
  assert.equal(preview.description, "Acme · Remote");
  assert.equal(preview.image, null, "only https images");
});

test("a short reply in the thread continues the last question, even after a refusal", async () => {
  const { RequestRuntime } = await import("./runtime.mjs");
  const { mkdtemp } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = await mkdtemp(join(tmpdir(), "bp-follow-"));
  const seen = [];
  const slack = { post: async () => ({ ts: "9.9" }), update: async () => {} };
  const runtime = new RequestRuntime(dir, slack, {
    now: () => Date.parse("2026-11-10T15:00:00Z"),
    events: async (criteria) => {
      seen.push(["events", criteria]);
      return { text: "ok", blocks: [] };
    },
    jobs: async (criteria) => {
      seen.push(["jobs", criteria]);
      return { text: "ok", blocks: [] };
    },
  });
  await runtime.init();
  const ask = async (id, text) => {
    await runtime.accept({
      event_id: id,
      event: {
        type: "app_mention",
        ts: "5.5",
        thread_ts: "5.5",
        channel: "C0CG7D4HQEM",
        user: "U08C009FWK1",
        text,
      },
    });
    await runtime.queue;
  };
  await ask("E1", "<@U1> networking events near Elmwood");
  await ask("E2", "<@U1> just this weekend");
  assert.equal(seen.at(-1)[0], "events");
  assert.equal(seen.at(-1)[1].from, "2026-11-14");
  await ask("E3", "<@U1> remote jobs paying over 80k");
  await ask("E4", "<@U1> senior");
  assert.equal(seen.at(-1)[0], "jobs");
  assert.deepEqual(
    [
      seen.at(-1)[1].workMode,
      seen.at(-1)[1].minAnnualPay,
      seen.at(-1)[1].seniority,
    ],
    ["remote", 80000, "senior"],
  );
  await ask("E5", "<@U1> free tech events this week");
  await ask("E6", "<@U1> what about tomorrow");
  assert.deepEqual(
    [seen.at(-1)[1].topic, seen.at(-1)[1].admission, seen.at(-1)[1].from],
    ["tech", "free", "2026-11-11"],
  );
});

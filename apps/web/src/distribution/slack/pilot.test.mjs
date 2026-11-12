const { Response, URL, structuredClone } = globalThis;
import assert from "node:assert/strict";
import test from "node:test";
import { occurrences, readApproved } from "../../events/wnyPulse/read.mjs";
import { deliver, fingerprint, TEAM } from "./approval.mjs";
import { draft as feedDraft } from "./feeds/drafts.mjs";
import { eventsToday } from "./feeds/content.mjs";

const from = new Date("2026-11-09T12:00:00Z");
const to = new Date("2026-11-16T12:00:00Z");
const event = {
  id: "d62ddcdb-0faa-4da8-88ce-5a66c6ad9dee",
  title: "Coffee",
  status: "approved",
  start_datetime: "2026-10-27T12:30:00Z",
  recurrence_rule: "FREQ=WEEKLY;BYDAY=TU",
  event_exceptions: [],
};
test("weekly recurrence uses source UTC time, deduplicates, and excludes unapproved events", () => {
  const rows = occurrences(
    [event, event, { ...event, status: "pending" }],
    from,
    to,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].start, "2026-11-10T12:30:00.000Z");
  const today = eventsToday(
    {
      events: [
        {
          ...rows[0],
          url: "https://example.org/e",
          date: "2026-11-10",
          origin: "WNY Pulse",
        },
      ],
    },
    new Date("2026-11-10T11:00:00Z"),
  );
  assert.match(today.text, /7:30 AM/);
});
test("cancelled, moved-out, and moved-in occurrences obey the final date window", () => {
  const exception = {
    original_date: "2026-11-10T12:30:00Z",
    exception_type: "deleted",
  };
  assert.equal(
    occurrences([{ ...event, event_exceptions: [exception] }], from, to).length,
    0,
  );
  assert.equal(
    occurrences(
      [
        {
          ...event,
          event_exceptions: [
            {
              ...exception,
              exception_type: "modified",
              new_start_datetime: "2026-12-01T12:30:00Z",
            },
          ],
        },
      ],
      from,
      to,
    ).length,
    0,
  );
  const moved = {
    original_date: "2026-11-03T12:30:00Z",
    exception_type: "modified",
    new_start_datetime: "2026-11-11T12:30:00Z",
    title_override: "Moved coffee",
  };
  assert.equal(
    occurrences([{ ...event, event_exceptions: [moved] }], from, to).length,
    2,
  );
});
test("untrusted event text cannot mention Slack members", () => {
  const rows = occurrences(
    [{ ...event, title: "<!channel> *Coffee*" }],
    from,
    to,
  );
  const draft = eventsToday(
    {
      events: rows.map((row) => ({
        ...row,
        url: "https://example.org/e",
        date: row.start.slice(0, 10),
        origin: "WNY Pulse",
      })),
    },
    new Date(rows[0].start),
  );
  assert.ok(!draft.text.includes("<!channel>"));
  assert.match(draft.text, /&lt;!channel&gt;/);
});
test("public reader fails closed when the calendar interface changes", async () => {
  await assert.rejects(
    readApproved(async () => new Response("<html>changed</html>")),
    /interface changed/,
  );
});
test("sender rejects changed content, expired drafts, and public channels before posting", async () => {
  const draft = feedDraft("This Week in Buffalo", "#general");
  const never = () => {
    throw new Error("network must not be reached");
  };
  await assert.rejects(
    deliver({ ...draft, text: "changed" }, draft.sha256, "test", never),
    /approval/,
  );
  const expired = { ...draft, checkedAt: from.toISOString() };
  await assert.rejects(
    deliver(expired, fingerprint(expired), "test", never),
    /expired/,
  );
  const calls = [];
  const fetcher = async (url) => {
    const method = new URL(url).pathname.split("/").at(-1);
    calls.push(method);
    return Response.json(
      method === "auth.test"
        ? { ok: true, team_id: TEAM, bot_id: "bot", user_id: "bot-user" }
        : { ok: true, channel: { is_private: false, is_member: true } },
    );
  };
  await assert.rejects(
    deliver(draft, draft.sha256, "test", fetcher),
    /private/,
  );
  assert.deepEqual(calls, ["auth.test", "conversations.info"]);
});
test("sender posts exact approved content only after workspace and membership checks", async () => {
  const draft = feedDraft("This Week in Buffalo", "#general");
  const calls = [];
  const fetcher = async (url, options) => {
    const method = new URL(url).pathname.split("/").at(-1);
    calls.push(method);
    if (method === "auth.test")
      return Response.json({
        ok: true,
        team_id: TEAM,
        bot_id: "bot",
        user_id: "bot-user",
      });
    if (method === "conversations.info")
      return Response.json({
        ok: true,
        channel: { is_private: true, is_member: true },
      });
    if (method === "conversations.members")
      return Response.json({
        ok: true,
        members: ["U08C009FWK1", "ULTREDPJ8", "bot-user"],
      });
    assert.equal(JSON.parse(options.body).text, draft.text);
    assert.deepEqual(JSON.parse(options.body).blocks, draft.blocks);
    return Response.json({ ok: true, ts: "123", channel: draft.channel });
  };
  await deliver(draft, draft.sha256, "test", fetcher);
  assert.equal(calls.at(-1), "chat.postMessage");
});

test("approval binds the blocks as well as the text", async () => {
  const draft = feedDraft("This Week in Buffalo", "#general");
  const changed = structuredClone(draft);
  changed.blocks[0].text.text = "Changed";
  await assert.rejects(
    deliver(changed, draft.sha256, "test", () => {
      throw new Error("must not send");
    }),
    /approval/,
  );
});

test("the public reader keeps only allowlisted https event images", () => {
  const image =
    "https://716coffee.club/assets/images/BOCC-header-image-coffee-background.png";
  assert.equal(
    occurrences([{ ...event, image_url: image }], from, to)[0].image,
    image,
  );
  for (const value of [
    "http://716coffee.club/image.png",
    "https://127.0.0.1/image.png",
    "https://716coffee.club.evil.test/image.png",
    null,
  ])
    assert.equal(
      occurrences([{ ...event, image_url: value }], from, to)[0].image,
      undefined,
    );
});

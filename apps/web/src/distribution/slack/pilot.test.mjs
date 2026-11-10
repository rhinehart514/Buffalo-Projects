const { Response, URL, structuredClone } = globalThis;
import assert from "node:assert/strict";
import test from "node:test";
import { occurrences, readApproved } from "../../events/wnyPulse/read.mjs";
import { makeDraft, deliver, fingerprint, TEAM } from "./digest.mjs";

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
  assert.match(
    makeDraft(rows, from.toISOString(), from, to).text,
    /7:30 AM EST/,
  );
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
  const draft = makeDraft(rows, from.toISOString(), from, to);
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
  const draft = makeDraft([], new Date().toISOString(), from, to);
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
  const draft = makeDraft([], new Date().toISOString(), from, to);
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

test("visual draft approval binds blocks and preserves readable fallback", async () => {
  const draft = makeDraft(
    occurrences([event], from, to),
    new Date().toISOString(),
    from,
    to,
  );
  assert.equal(draft.blocks[0].type, "header");
  assert.match(draft.text, /Coffee/);
  const changed = structuredClone(draft);
  changed.blocks[0].text.text = "Changed";
  await assert.rejects(
    deliver(changed, draft.sha256, "test", () => {
      throw new Error("must not send");
    }),
    /approval/,
  );
  assert.throws(
    () =>
      makeDraft(
        Array(25).fill(occurrences([event], from, to)[0]),
        new Date().toISOString(),
        from,
        to,
      ),
    /too long/,
  );
});

test("featured source image is optional, allowlisted, and bound to approval", () => {
  const image =
    "https://716coffee.club/assets/images/BOCC-header-image-coffee-background.png";
  const rows = occurrences([{ ...event, image_url: image }], from, to);
  assert.equal(rows[0].image, image);
  const draft = makeDraft(rows, new Date().toISOString(), from, to);
  assert.equal(draft.blocks.find((b) => b.type === "image")?.image_url, image);
  const two = makeDraft(
    [rows[0], { ...rows[0], id: "another" }],
    new Date().toISOString(),
    from,
    to,
  );
  assert.equal(two.blocks.filter((b) => b.type === "image").length, 1);
  assert.equal(
    two.blocks.some((b) => b.accessory),
    false,
  );
  for (const value of [
    "http://716coffee.club/image.png",
    "https://127.0.0.1/image.png",
    "https://716coffee.club.evil.test/image.png",
    null,
  ]) {
    assert.equal(
      occurrences([{ ...event, image_url: value }], from, to)[0].image,
      undefined,
    );
  }
});

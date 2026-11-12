import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { join } from "node:path";
import { feedbackModal, withoutFeedback } from "./presentation.mjs";

/**
 * Durable feedback journal (`feedback.json` in the state directory). One vote
 * per person per answer: a second vote replaces the first. Raw request text is
 * stored only when the request-text permission is on; the person's own note is
 * always kept, because writing it to us is the point.
 */
export class FeedbackJournal {
  constructor(directory, { now = Date.now } = {}) {
    this.path = join(directory, "feedback.json");
    this.directory = directory;
    this.now = now;
    this.items = [];
    this.saves = Promise.resolve();
  }
  async init() {
    await mkdir(this.directory, { recursive: true, mode: 0o700 });
    try {
      const rows = JSON.parse(await readFile(this.path, "utf8"));
      if (!Array.isArray(rows)) throw new Error("Feedback journal unreadable");
      this.items = rows;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    return this;
  }
  save() {
    const save = this.saves.then(async () => {
      await writeFile(
        this.path + ".tmp",
        JSON.stringify(this.items.slice(-5000)),
        {
          mode: 0o600,
        },
      );
      await rename(this.path + ".tmp", this.path);
    });
    this.saves = save.catch(() => {});
    return save;
  }
  find(requestId, user) {
    return this.items.find(
      (item) =>
        item.requestId === requestId && item.user === user && item.rating,
    );
  }
  /** Records or changes one person's rating of one answer. */
  async vote({ requestId, user, rating, request }) {
    let item = this.find(requestId, user);
    if (item) {
      item.rating = rating;
      item.changedAt = new Date(this.now()).toISOString();
    } else {
      item = {
        at: new Date(this.now()).toISOString(),
        user,
        requestId,
        ...describe(request),
        rating,
      };
      this.items.push(item);
    }
    await this.save();
    return item;
  }
  /** Attaches an optional note to the person's rating of that answer. */
  async comment({ requestId, user, comment, request }) {
    const text = String(comment || "")
      .trim()
      .slice(0, 1000);
    if (!text) return null;
    let item = this.find(requestId, user);
    if (!item) {
      item = {
        at: new Date(this.now()).toISOString(),
        user,
        requestId,
        ...describe(request),
        rating: "not_helpful",
      };
      this.items.push(item);
    }
    item.comment = text;
    await this.save();
    return item;
  }
  /** Free-standing feedback: `/buffalo feedback …` or a DM starting with "feedback:". */
  async note({ user, comment, surface }) {
    const text = String(comment || "")
      .trim()
      .slice(0, 1000);
    if (!text) return null;
    const item = {
      at: new Date(this.now()).toISOString(),
      user,
      requestId: null,
      kind: "general",
      surface,
      rating: null,
      comment: text,
    };
    this.items.push(item);
    await this.save();
    return item;
  }
}

/** Only the structured request record; raw text only when it was permitted. */
function describe(request) {
  return {
    kind: request?.kind || "unknown",
    surface: request?.surface || null,
    criteria: request?.criteria ?? null,
  };
}

/** The `service.mjs feedback` report: counts, then every note newest first. */
export function summarizeFeedback(items) {
  const count = (filter) => items.filter(filter).length;
  const lines = [
    `Feedback: ${items.length} item${items.length === 1 ? "" : "s"} · ${count((i) => i.rating === "helpful")} helpful · ${count((i) => i.rating === "not_helpful")} not helpful · ${count((i) => !i.rating)} notes`,
    "",
    "By request kind:",
  ];
  const kinds = [
    ...new Set(items.map((item) => item.kind || "unknown")),
  ].sort();
  for (const kind of kinds) {
    const rows = items.filter((item) => (item.kind || "unknown") === kind);
    lines.push(
      `  ${kind.padEnd(10)} helpful ${String(rows.filter((i) => i.rating === "helpful").length).padStart(3)}   not helpful ${String(rows.filter((i) => i.rating === "not_helpful").length).padStart(3)}   notes ${String(rows.filter((i) => !i.rating).length).padStart(3)}`,
    );
  }
  if (!kinds.length) lines.push("  none yet");
  const comments = items
    .filter((item) => item.comment)
    .sort((a, b) =>
      String(b.changedAt || b.at).localeCompare(String(a.changedAt || a.at)),
    );
  lines.push("", `Comments (${comments.length}, newest first):`);
  for (const item of comments) {
    const criteria = item.criteria ? " " + JSON.stringify(item.criteria) : "";
    lines.push(
      `  ${String(item.changedAt || item.at)
        .slice(0, 16)
        .replace(
          "T",
          " ",
        )}  ${(item.rating || "note").padEnd(11)} ${(item.kind || "unknown").padEnd(9)} ${item.user}${criteria}`,
      `    “${item.comment.replace(/\s+/g, " ")}”`,
    );
    if (item.request)
      lines.push(`    request: “${item.request.replace(/\s+/g, " ")}”`);
  }
  if (!comments.length) lines.push("  none yet");
  return lines.join("\n");
}

/**
 * Interactive handler for the answer buttons and the "Not helpful" note modal.
 * Registered in `actions.mjs` under the `feedback:` prefix.
 */
export const feedbackHandler = {
  prefix: "feedback:",
  async handle(action, context) {
    const { payload, slack, runtime, feedback } = context;
    if (!feedback) return;
    const user = payload.user?.id;
    if (action.type === "view_submission") {
      const requestId = String(action.view?.private_metadata || "");
      const comment = action.view?.state?.values?.comment?.text?.value;
      await feedback.comment({
        requestId,
        user,
        comment,
        request: runtime.describe(requestId),
      });
      return;
    }
    const rating =
      action.action_id === "feedback:helpful"
        ? "helpful"
        : action.action_id === "feedback:not_helpful"
          ? "not_helpful"
          : null;
    if (
      !rating ||
      !/^[\w.:-]{1,200}$/.test(String(action.value ?? "")) ||
      action.value == null
    )
      return;
    // The modal must open within Slack's three-second trigger window, so first.
    if (rating === "not_helpful" && payload.trigger_id)
      await slack
        .openView(payload.trigger_id, feedbackModal(action.value))
        .catch(() => {});
    await feedback.vote({
      requestId: action.value,
      user,
      rating,
      request: runtime.describe(action.value),
    });
    const blocks = withoutFeedback(payload.message?.blocks, rating);
    const text = payload.message?.text || "Answer";
    const replace =
      payload.container?.is_ephemeral || !payload.message?.ts
        ? slack.respond(payload.response_url, {
            replace_original: true,
            text,
            blocks,
          })
        : slack.update(payload.message.ts, {
            channel: payload.container?.channel_id || payload.channel?.id,
            text,
            blocks,
          });
    // Not awaited: Slack needs the acknowledgement within three seconds.
    context.after?.(
      replace.catch(() => {
        /* The vote is saved; a failed cosmetic update is never retried as a post. */
      }),
    );
  },
};

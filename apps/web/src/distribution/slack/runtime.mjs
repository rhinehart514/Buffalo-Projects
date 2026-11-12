import { createAnswers } from "./answers.mjs";
import { RequestInterpreter } from "./interpreter.mjs";
import { RequestJournal } from "./journal.mjs";
import { SlackSurfaces } from "./surfaces.mjs";
import { withFeedback, withIgnored } from "./presentation.mjs";
import { DEFAULT_ACCESS, PILOT_CHANNEL } from "./access.mjs";
import { createActionRouter } from "./actions.mjs";
const { setTimeout, clearTimeout } = globalThis;

const message = (text, channel, thread_ts) => ({
  channel: channel || PILOT_CHANNEL,
  text,
  thread_ts,
});
/** A thread remembers the last search of each person for this long. */
const CONTEXT_MS = 1_800_000;
const SEARCH_TIMEOUT_MS = 30_000;
const MAX_PENDING = 5;
const OPENING = {
  events:
    "Searching WNY Pulse and Buffalo Projects… Results will appear here in this thread.",
  jobs: "Searching Buffalo Projects jobs… Results will appear here.",
  resources: "Looking for programs and funding… Results will appear here.",
  request: "Looking that up… Results will appear here.",
};
const FAILED =
  "I could not finish that search. Please ask again to retry. No registration or submission was made.";
const INTERRUPTED =
  "The search was interrupted by a restart. Please ask again to retry.";

/**
 * Admitted questions from every surface (mention, DM, slash command) share one
 * lifecycle: journal before acknowledging, answer at once when no search is
 * needed, otherwise post “Looking that up…”, read the message, search, and
 * update that same message within 30 seconds. An uncertain write is never
 * reposted. Message text is never journaled.
 *
 * Options: `events`, `jobs`, `resources`, `home`, `preview` replace the default
 * search-and-present steps (see `answers.mjs`); `understand` is the optional
 * model reader and `resolve` the event-name lookup (see `interpreter.mjs`).
 */
export class RequestRuntime {
  constructor(
    directory,
    slack,
    {
      understand = null,
      resolve,
      now = Date.now,
      access = () => DEFAULT_ACCESS,
      feedback = null,
      actions = createActionRouter(),
      ...answers
    } = {},
  ) {
    this.slack = slack;
    this.now = now;
    this.access = access instanceof Function ? access : () => access;
    this.feedback = feedback;
    this.actions = actions;
    this.answers = { ...createAnswers(), ...answers };
    this.interpreter = new RequestInterpreter({
      understand,
      resolve,
      feedback: Boolean(feedback),
    });
    this.journal = new RequestJournal(directory);
    this.background = [];
    this.surfaces = new SlackSurfaces({
      journal: this.journal,
      slack,
      answers: this.answers,
      now,
      background: this.background,
    });
    /** Last search per `thread:user`, so a short reply can refine it. */
    this.context = new Map();
    this.responseUrls = new Map();
    this.pending = 0;
    this.queue = Promise.resolve();
  }

  get saves() {
    return this.journal.saves;
  }

  async init() {
    await this.journal.init(async (row) => {
      if (row.surface === "slash") return "interrupted";
      try {
        await this.slack.update(
          row.ts,
          message(INTERRUPTED, row.channel, row.thread),
        );
        return "interrupted";
      } catch {
        return "uncertain";
      }
    });
    for (const row of this.journal.rows())
      if (row.criteria && row.user && this.now() - row.at < CONTEXT_MS)
        this.context.set(`${row.thread || row.channel}:${row.user}`, {
          at: row.at,
          kind: row.kind || "events",
          criteria: row.criteria,
        });
  }

  /** The structured record of one answered request, for feedback. */
  describe(id) {
    const row = this.journal.get(id);
    return row
      ? {
          kind: row.kind || "events",
          surface: row.surface || "mention",
          criteria: row.criteria ?? null,
        }
      : null;
  }

  /** An admitted `app_mention` or direct-message event. */
  accept(payload) {
    const event = payload.event;
    const dm = event.channel_type === "im" || event.type === "message";
    return this.handle({
      id: payload.event_id,
      user: event.user,
      text: event.text,
      channel: event.channel || PILOT_CHANNEL,
      // Mentions answer in a thread; DMs answer in the conversation itself.
      thread: dm ? event.thread_ts : event.thread_ts || event.ts,
      surface: dm ? "dm" : "mention",
    });
  }

  /** An admitted `/buffalo` slash command. */
  acceptCommand(command) {
    const id = `slash:${command.trigger_id}`;
    this.responseUrls.set(id, command.response_url);
    return this.handle({
      id,
      user: command.user_id,
      text: command.text,
      channel: command.channel_id,
      thread: undefined,
      surface: "slash",
    });
  }

  /** Interactive payloads (buttons, modals), routed by prefix. */
  act(payload) {
    return this.actions(payload, {
      payload,
      slack: this.slack,
      runtime: this,
      feedback: this.feedback,
      access: this.access(),
      after: (promise) => this.background.push(promise),
    });
  }

  home(user) {
    return this.surfaces.home(user);
  }

  welcome(payload) {
    if (this.journal.broken) throw new Error("Request state unavailable");
    return this.surfaces.welcome(payload);
  }

  unfurl(payload) {
    if (this.journal.broken) throw new Error("Request state unavailable");
    return this.surfaces.unfurl(payload);
  }

  async handle(request) {
    if (this.journal.broken) throw new Error("Request state unavailable");
    if (this.journal.has(request.id)) return false;
    const key = `${request.thread || request.channel}:${request.user}`;
    const recent = this.context.get(key);
    const previous =
      recent && this.now() - recent.at < CONTEXT_MS ? recent : undefined;
    const immediate = this.interpreter.immediate(
      request.text,
      previous,
      new Date(this.now()),
    );
    // Save admission before acknowledging Socket Mode.
    const row = await this.journal.claim({
      id: request.id,
      thread: request.thread,
      channel: request.channel,
      user: request.user,
      at: this.now(),
      status: "claimed",
      kind: immediate?.kind ?? "request",
      surface: request.surface,
      criteria: immediate?.parsed.criteria,
    });
    if (immediate?.parsed.note) {
      await this.feedback.note({
        user: request.user,
        comment: immediate.parsed.note,
        surface: request.surface,
      });
      immediate.parsed = {
        help: "Thanks, your note was saved for the Buffalo Projects team.",
      };
    }
    const overloaded = this.pending >= MAX_PENDING;
    const answered = Boolean(immediate?.parsed.help) || overloaded;
    const opening = overloaded
      ? "Several searches are running. Please try again in a moment."
      : immediate?.parsed.help || OPENING[immediate?.kind ?? "request"];
    if (immediate?.parsed.help) this.remember(key, immediate.kind, previous);
    const write = this.writer(request, row);
    this.pending++;
    const opened = write({ text: opening }, false).then(async (posted) => {
      row.ts = request.surface === "slash" ? "slash" : posted.ts;
      row.status = answered ? "done" : "searching";
      await this.journal.save();
    });
    opened.catch(() => {});
    this.queue = this.queue
      .then(() =>
        this.answer({ request, row, key, previous, immediate, opened, write }),
      )
      .catch(() => {
        this.journal.broken = true;
      });
    return true;
  }

  /** Reads, searches and replaces the opening message; runs one request at a time. */
  async answer({ request, row, key, previous, immediate, opened, write }) {
    let timer;
    try {
      await opened;
      if (row.status === "done") return;
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Search timed out")),
          SEARCH_TIMEOUT_MS,
        );
      });
      const draft = await Promise.race([
        this.search(request, row, key, previous, immediate),
        timeout,
      ]);
      await write(draft, true);
      row.status = "done";
      row.elapsedMs = this.now() - row.at;
    } catch {
      row.status = "uncertain";
      if (row.ts)
        try {
          await write({ text: FAILED }, true);
          row.status = "failed";
        } catch {
          /* Never make another post after an uncertain write. */
        }
    } finally {
      if (timer) clearTimeout(timer);
      this.responseUrls.delete(row.id);
      await this.journal.save();
      this.pending--;
    }
  }

  async search(request, row, key, previous, immediate) {
    const now = new Date(this.now());
    const { kind, parsed } =
      immediate ?? (await this.interpreter.read(request.text, now, previous));
    row.kind = kind;
    if (!parsed.criteria) {
      this.remember(key, kind, previous);
      return message(parsed.help, request.channel, request.thread);
    }
    row.criteria = parsed.criteria;
    await this.journal.save();
    const answer =
      kind === "jobs"
        ? await this.answers.jobs(parsed.criteria, now)
        : kind === "resources"
          ? await this.answers.resources(parsed.criteria, now)
          : await this.answers.events(parsed.criteria, now, request.text);
    this.context.set(key, { at: this.now(), kind, criteria: parsed.criteria });
    // Words that were not used stay in memory for this reply only.
    const draft = withIgnored(answer, parsed.ignored);
    return this.feedback && this.access().feedback
      ? withFeedback(draft, row.id)
      : draft;
  }

  /** A refused or clarified question is still the topic of the thread. */
  remember(key, kind, previous) {
    if (!["events", "jobs"].includes(kind)) return;
    this.context.set(key, {
      at: this.now(),
      kind,
      criteria: previous?.kind === kind ? previous.criteria : undefined,
    });
  }

  /** Posts or replaces the request's one message on the surface it came from. */
  writer(request, row) {
    if (request.surface === "slash") {
      const visibility = this.access().slashVisibility || "ephemeral";
      return (draft, replace) =>
        this.slack.respond(this.responseUrls.get(row.id), {
          response_type: visibility,
          replace_original: replace || undefined,
          text: draft.text,
          blocks: draft.blocks || undefined,
        });
    }
    return (draft, replace) =>
      replace
        ? this.slack.update(row.ts, {
            ...draft,
            channel: request.channel,
            thread_ts: request.thread,
          })
        : this.slack.post(message(draft.text, request.channel, request.thread));
  }
}

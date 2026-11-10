import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { join } from "node:path";
import {
  hasReferenceRequest,
  resolveEventRequest,
} from "../../events/searchReference.mjs";
import { interpret } from "../../events/searchCriteria.mjs";
import { searchEvents } from "../../events/searchRequests.mjs";
import { interpretJobRequest, searchJobs, widerJobSearch } from "../../jobs/searchRequests.mjs";
import {
  interpretResourceRequest,
  searchResources,
} from "../../opportunityActions/searchRequests.mjs";
import {
  presentEvents,
  presentHome,
  presentJobs,
  presentResources,
  presentUnfurl,
  presentWelcome,
  withFeedback,
  withIgnored,
} from "./presentation.mjs";
import { DEFAULT_ACCESS, PILOT_CHANNEL } from "./access.mjs";
import { ASK_HELP, CLARIFY, routeRequest } from "./route.mjs";
import { createActionRouter } from "./actions.mjs";
import { linkTarget, readPreview } from "./unfurl.mjs";
const { setTimeout, clearTimeout } = globalThis;
const message = (text, channel, thread_ts) => ({
  channel: channel || PILOT_CHANNEL,
  text,
  thread_ts,
});
const CONTEXT_MS = 1800000;
const OPENING = {
  events:
    "Searching WNY Pulse and Buffalo Projects… Results will appear here in this thread.",
  jobs: "Searching Buffalo Projects jobs… Results will appear here.",
  resources: "Looking for programs and funding… Results will appear here.",
  request: "Looking that up… Results will appear here.",
};

/**
 * Admitted requests from every surface (mention, DM, slash command) share one
 * lifecycle: journal before acknowledging, post "Searching…", answer within
 * 30 seconds by updating that same message, never repost after an uncertain
 * write. Raw request text is never journaled.
 */
export class RequestRuntime {
  constructor(
    directory,
    slack,
    {
      reply = async (...args) => presentEvents(await searchEvents(...args)),
      jobs = async (criteria) => {
        const result = await searchJobs(criteria);
        // A dead end offers the nearest search that has openings.
        if (!result.matches.length && !result.unavailable) result.wider = await widerJobSearch(criteria).catch(() => null);
        return presentJobs(result);
      },
      resources = async (criteria) => presentResources(await searchResources(criteria)),
      homeView = async (now) => {
        const [events, jobs] = await Promise.allSettled([
          searchEvents("events this week", now),
          searchJobs({ limit: 5 }),
        ]);
        return presentHome({
          events: events.status === "fulfilled" && events.value.matches ? events.value : null,
          jobs: jobs.status === "fulfilled" ? jobs.value : null,
        });
      },
      preview = async (target) => presentUnfurl(await readPreview(target)),
      now = Date.now,
      resolve = resolveEventRequest,
      understand = null,
      access = () => DEFAULT_ACCESS,
      feedback = null,
      actions = createActionRouter(),
    } = {},
  ) {
    this.directory = directory;
    this.slack = slack;
    this.reply = reply;
    this.jobs = jobs;
    this.resources = resources;
    this.homeView = homeView;
    this.preview = preview;
    this.now = now;
    this.resolve = resolve;
    /** Optional model reading of each request; local parsing answers when it is absent or fails. */
    this.understand = understand;
    this.access = typeof access === "function" ? access : () => access;
    this.feedback = feedback;
    this.actions = actions;
    /** When true every event request is interpreted asynchronously by `resolve`. */
    this.deferred = false;
    /** When true (the `allowRequestText` permission) feedback may keep the request text. */
    this.keepRequestText = false;
    this.requestText = new Map();
    this.responseUrls = new Map();
    this.homes = new Map();
    this.records = new Map();
    this.context = new Map();
    this.pending = 0;
    this.queue = Promise.resolve();
    this.background = [];
    this.saves = Promise.resolve();
    this.broken = false;
  }
  async init() {
    await mkdir(this.directory, { recursive: true, mode: 0o700 });
    try {
      const rows = JSON.parse(
        await readFile(join(this.directory, "requests.json"), "utf8"),
      );
      for (const row of rows) this.records.set(row.id, row);
    } catch (error) {
      if (error.code !== "ENOENT")
        throw new Error(
          "Request journal unreadable; refusing possible duplicate sends",
        );
    }
    for (const row of this.records.values()) {
      if (row.status === "searching" && row.ts) {
        if (row.surface === "slash") row.status = "interrupted";
        else
          try {
            await this.slack.update(
              row.ts,
              message(
                "The search was interrupted by a restart. Please ask again to retry.",
                row.channel,
                row.thread,
              ),
            );
            row.status = "interrupted";
          } catch {
            row.status = "uncertain";
          }
      }
      if (row.criteria && this.now() - row.at < CONTEXT_MS && row.user)
        this.context.set(`${row.thread || row.channel}:${row.user}`, {
          at: row.at,
          kind: row.kind || "events",
          criteria: row.criteria,
        });
    }
    await this.save();
  }
  async save() {
    const save = this.saves.then(async () => {
      const rows = [...this.records.values()].slice(-2000);
      await writeFile(
        join(this.directory, "requests.json.tmp"),
        JSON.stringify(rows),
        { mode: 0o600 },
      );
      await rename(
        join(this.directory, "requests.json.tmp"),
        join(this.directory, "requests.json"),
      );
    });
    this.saves = save.catch(() => {
      this.broken = true;
    });
    return save;
  }
  /** The structured record of one answered request, for feedback. */
  describe(id) {
    const row = this.records.get(id);
    if (!row) return null;
    return {
      kind: row.kind || "events",
      surface: row.surface || "mention",
      criteria: row.criteria ?? null,
      ...(this.keepRequestText && this.requestText.has(id)
        ? { text: this.requestText.get(id) }
        : {}),
    };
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
  classify(request, previous, { local = false } = {}) {
    const route = routeRequest(request.text, previous?.kind);
    // Feedback, help and direct answers stay local; every search question goes to the reader.
    if (this.understand && !local && !["feedback", "help", "say"].includes(route.kind))
      return { kind: "request", parsed: { model: true } };
    const prior = (kind) => (previous?.kind === kind ? previous.criteria : undefined);
    switch (route.kind) {
      case "feedback":
        if (!this.feedback)
          return { kind: "feedback", parsed: { help: "Feedback isn't being collected right now." } };
        return route.note
          ? { kind: "feedback", parsed: { note: route.note } }
          : {
              kind: "feedback",
              parsed: {
                help: "Add a note after feedback, like “feedback: the jobs list was out of date”.",
              },
            };
      case "help":
        return { kind: "help", parsed: { help: ASK_HELP } };
      case "say":
        return { kind: "help", parsed: { help: route.text } };
      case "clarify":
        return { kind: "clarify", parsed: { help: CLARIFY } };
      case "jobs":
        return {
          kind: "jobs",
          parsed: interpretJobRequest(request.text, prior("jobs"), { followUp: route.followUp }),
        };
      case "resources":
        {
          const parsed = interpretResourceRequest(request.text);
          // A vague programs question still reaches the search, which says plainly when it can't answer.
          return { kind: "resources", parsed: parsed.help ? { criteria: { kinds: [] } } : parsed };
        }
      case "unknown":
        if (!this.deferred && !hasReferenceRequest(request.text)) {
          const local = interpret(request.text, new Date(this.now()), prior("events"), { followUp: route.followUp });
          if (!local.criteria) return { kind: "clarify", parsed: { help: CLARIFY } };
          return { kind: "events", parsed: local };
        }
        return { kind: "events", parsed: { pending: true, followUp: route.followUp } };
      default:
        return {
          kind: "events",
          parsed:
            this.deferred || hasReferenceRequest(request.text)
              ? { pending: true, followUp: route.followUp }
              : interpret(request.text, new Date(this.now()), prior("events"), { followUp: route.followUp }),
        };
    }
  }
  async handle(request) {
    if (this.broken) throw new Error("Request state unavailable");
    if (this.records.has(request.id)) return false;
    const { channel, thread } = request;
    const key = `${thread || channel}:${request.user}`;
    const recent = this.context.get(key);
    const previous = recent && this.now() - recent.at < CONTEXT_MS ? recent : undefined;
    const { kind, parsed } = this.classify(request, previous);
    // A refused or clarified question is still the topic of the thread.
    if (["events", "jobs"].includes(kind) && parsed.help)
      this.context.set(key, {
        at: this.now(),
        kind,
        criteria: previous?.kind === kind ? previous.criteria : undefined,
      });
    const row = {
      id: request.id,
      thread,
      channel,
      user: request.user,
      at: this.now(),
      status: "claimed",
      kind,
      surface: request.surface,
      criteria: parsed.criteria,
    };
    this.records.set(row.id, row);
    // Save admission before acking Socket Mode. No raw Slack text is persisted.
    await this.save();
    if (this.keepRequestText && ["events", "jobs", "resources"].includes(kind)) {
      this.requestText.set(row.id, String(request.text).slice(0, 500));
      if (this.requestText.size > 500)
        this.requestText.delete(this.requestText.keys().next().value);
    }
    if (parsed.note) {
      await this.feedback.note({ user: request.user, comment: parsed.note, surface: request.surface });
      parsed.help = "Thanks, your note was saved for the Buffalo Projects team.";
    }
    const overloaded = this.pending >= 5;
    this.pending++;
    const opening =
      parsed.help ||
      (overloaded
        ? "Several searches are running. Please try again in a moment."
        : OPENING[kind]);
    const slash = request.surface === "slash";
    const visibility = this.access().slashVisibility || "ephemeral";
    const write = (draft, replace) =>
      slash
        ? this.slack.respond(this.responseUrls.get(row.id), {
            response_type: visibility,
            ...(replace ? { replace_original: true } : {}),
            text: draft.text,
            ...(draft.blocks ? { blocks: draft.blocks } : {}),
          })
        : replace
          ? this.slack.update(row.ts, { ...draft, channel, thread_ts: thread })
          : this.slack.post(message(draft.text, channel, thread));
    const opened = write({ text: opening }, false).then(async (posted) => {
      row.ts = slash ? "slash" : posted.ts;
      row.status = parsed.help || overloaded ? "done" : "searching";
      await this.save();
    });
    opened.catch(() => {});
    this.queue = this.queue
      .then(async () => {
        let timer;
        let expired = false;
        let kindUsed = kind;
        try {
          await opened;
          if (row.status === "done") return;
          const timeout = new Promise((_, reject) => {
            timer = setTimeout(() => {
              expired = true;
              reject(new Error("Search timed out"));
            }, 30000);
          });
          const operation = async () => {
            let active = kind;
            let resolved = parsed;
            if (parsed.model) {
              let reading;
              try {
                reading = await this.understand(request.text, new Date(this.now()), previous);
              } catch {
                reading = undefined; // Cap, outage or refusal: the local parser answers.
              }
              ({ kind: active, parsed: resolved } =
                reading ?? this.classify(request, previous, { local: true }));
              row.kind = active;
            }
            if (resolved.pending)
              resolved = await this.resolve(
                request.text,
                new Date(this.now()),
                previous?.kind === "events" ? previous.criteria : undefined,
                { followUp: resolved.followUp },
              );
            if (expired) throw new Error("Search timed out");
            if (!resolved.criteria) {
              if (["events", "jobs"].includes(active))
                this.context.set(key, {
                  at: this.now(),
                  kind: active,
                  criteria: previous?.kind === active ? previous.criteria : undefined,
                });
              return message(resolved.help, channel, thread);
            }
            kindUsed = active;
            row.criteria = resolved.criteria;
            await this.save();
            const now = new Date(this.now());
            // The addressed message reaches the reply in memory only; it is never journaled.
            const answer =
              active === "jobs"
                ? await this.jobs(row.criteria, now)
                : active === "resources"
                  ? await this.resources(row.criteria, now)
                  : await this.reply(row.criteria, now, resolved.request);
            // Ignored words stay in memory for this reply only; they are never journaled.
            const draft = withIgnored(answer, resolved.ignored);
            return this.feedback && this.access().feedback
              ? withFeedback(draft, row.id)
              : draft;
          };
          const draft = await Promise.race([operation(), timeout]);
          await write(draft, true);
          row.status = "done";
          row.elapsedMs = this.now() - row.at;
          if (row.criteria)
            this.context.set(key, { at: this.now(), kind: kindUsed, criteria: row.criteria });
        } catch {
          row.status = "uncertain";
          if (row.ts) {
            try {
              await write(
                {
                  text: "I could not finish that search. Please ask again to retry. No registration or submission was made.",
                },
                true,
              );
              row.status = "failed";
            } catch {
              /* Never make another post after an uncertain write. */
            }
          }
        } finally {
          if (timer) clearTimeout(timer);
          if (slash) this.responseUrls.delete(row.id);
          await this.save();
          this.pending--;
        }
      })
      .catch(() => {
        this.broken = true;
      });
    return true;
  }
  /** Interactive payloads (buttons, modals), routed by prefix. */
  async act(payload) {
    return this.actions(payload, {
      payload,
      slack: this.slack,
      runtime: this,
      feedback: this.feedback,
      access: this.access(),
      after: (promise) => this.background.push(promise),
    });
  }
  /** Publishes the App Home tab, at most once a minute per person. */
  async home(user) {
    const last = this.homes.get(user);
    if (last && this.now() - last < 60000) return false;
    this.homes.set(user, this.now());
    const work = this.homeView(new Date(this.now()))
      .then((view) => this.slack.publishHome(user, view))
      .catch(() => {});
    this.background.push(work);
    return true;
  }
  /** One welcome DM per new member, journaled before sending. */
  async welcome(payload) {
    if (this.broken) throw new Error("Request state unavailable");
    if (this.records.has(payload.event_id)) return false;
    const row = {
      id: payload.event_id,
      kind: "welcome",
      user: payload.event.user.id,
      at: this.now(),
      status: "claimed",
    };
    this.records.set(row.id, row);
    await this.save();
    const work = this.slack
      .welcome(row.user, presentWelcome())
      .then(() => {
        row.status = "done";
      })
      .catch(() => {
        row.status = "uncertain";
      })
      .finally(() => this.save());
    this.background.push(work);
    return true;
  }
  /** Previews of buffaloprojects.com record links pasted in admitted conversations. */
  async unfurl(payload) {
    if (this.broken) throw new Error("Request state unavailable");
    if (this.records.has(payload.event_id)) return false;
    const event = payload.event;
    const links = (event.links || [])
      .map((link) => ({ shared: link.url, target: linkTarget(link.url) }))
      .filter((link) => link.target)
      .slice(0, 3);
    if (!links.length) return false;
    const row = { id: payload.event_id, kind: "unfurl", at: this.now(), status: "claimed" };
    this.records.set(row.id, row);
    await this.save();
    const work = Promise.allSettled(links.map((link) => this.preview(link.target)))
      .then(async (cards) => {
        const unfurls = {};
        cards.forEach((card, index) => {
          if (card.status === "fulfilled") unfurls[links[index].shared] = card.value;
        });
        if (!Object.keys(unfurls).length) {
          row.status = "skipped";
          return;
        }
        await this.slack.unfurl({ channel: event.channel, ts: event.message_ts }, unfurls);
        row.status = "done";
      })
      .catch(() => {
        row.status = "uncertain";
      })
      .finally(() => this.save());
    this.background.push(work);
    return true;
  }
}

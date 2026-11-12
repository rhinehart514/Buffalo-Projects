import {
  hasReferenceRequest,
  resolveEventRequest,
} from "../../events/searchReference.mjs";
import {
  addDays,
  interpret as interpretEvents,
  localDay,
} from "../../events/searchCriteria.mjs";
import { interpretJobRequest } from "../../jobs/searchRequests.mjs";
import { interpretResourceRequest } from "../../opportunityActions/searchRequests.mjs";
import { ASK_HELP, CLARIFY, routeRequest } from "./route.mjs";

/**
 * What a message means, decided in one place. The answer is always
 * `{kind, parsed}`: `parsed` is `{criteria, ignored?}` for a search, `{help}`
 * for a direct answer, or `{note}` for feedback. Order:
 *
 * 1. Feedback, help and direct answers are decided locally, without a search.
 * 2. With a model reader configured, it reads every other message.
 * 3. Without one, or when it is capped, refused or failing, the local parsers
 *    answer the same message.
 */
export class RequestInterpreter {
  constructor({
    understand = null,
    resolve = resolveEventRequest,
    feedback = false,
  } = {}) {
    /** `(text, now, previous) → {kind, parsed}`; optional. */
    this.understand = understand;
    /** Resolves “similar to <event>” against the public catalog; async. */
    this.resolve = resolve;
    this.feedback = feedback;
  }

  /**
   * An answer that needs no search or model call, or null when the message
   * must be read first. Called before the request is acknowledged.
   */
  immediate(text, previous, now = new Date()) {
    const route = routeRequest(text, previous?.kind);
    if (route.kind === "feedback") {
      if (!this.feedback)
        return {
          kind: "feedback",
          parsed: { help: "Feedback isn't being collected right now." },
        };
      return route.note
        ? { kind: "feedback", parsed: { note: route.note } }
        : {
            kind: "feedback",
            parsed: {
              help: "Add a note after feedback, like “feedback: the jobs list was out of date”.",
            },
          };
    }
    if (route.kind === "help")
      return { kind: "help", parsed: { help: ASK_HELP } };
    if (route.kind === "say")
      return { kind: "help", parsed: { help: route.text } };
    if (route.kind === "nights") {
      const from = localDay(now);
      return {
        kind: "events",
        parsed: {
          criteria: { topic: "all", from, to: addDays(from, 27), ours: true },
        },
      };
    }
    if (this.understand) return null;
    const local = this.local(text, previous, route, now);
    return local.parsed.pending ? null : local;
  }

  /** The full reading of a message `immediate` could not answer. */
  async read(text, now, previous) {
    if (this.understand) {
      try {
        return await this.understand(text, now, previous);
      } catch {
        // Cap, outage or refusal: the local parsers answer the same message.
      }
    }
    const local = this.local(
      text,
      previous,
      routeRequest(text, previous?.kind),
      now,
    );
    if (!local.parsed.pending) return local;
    const prior = previous?.kind === "events" ? previous.criteria : undefined;
    return {
      kind: "events",
      parsed: await this.resolve(text, now, prior, {
        followUp: local.parsed.followUp,
      }),
    };
  }

  /** The hand-written parsers; `{parsed: {pending}}` when a public event name must be looked up. */
  local(text, previous, route, now = new Date()) {
    const prior = (kind) =>
      previous?.kind === kind ? previous.criteria : undefined;
    const followUp = route.followUp;
    switch (route.kind) {
      case "clarify":
        return { kind: "clarify", parsed: { help: CLARIFY } };
      case "jobs":
        return {
          kind: "jobs",
          parsed: interpretJobRequest(text, prior("jobs"), { followUp }),
        };
      case "resources": {
        const parsed = interpretResourceRequest(text);
        // A vague programs question still reaches the search, which says plainly when it can't answer.
        return {
          kind: "resources",
          parsed: parsed.help ? { criteria: { kinds: [] } } : parsed,
        };
      }
      default: {
        if (hasReferenceRequest(text))
          return { kind: "events", parsed: { pending: true, followUp } };
        const parsed = interpretEvents(text, now, prior("events"), {
          followUp,
        });
        if (route.kind === "unknown" && !parsed.criteria)
          return { kind: "clarify", parsed: { help: CLARIFY } };
        return { kind: "events", parsed };
      }
    }
  }
}

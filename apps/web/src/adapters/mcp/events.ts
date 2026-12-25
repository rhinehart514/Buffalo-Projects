import { z } from "zod";

import {
  CallbackRefused,
  type EventCallsPort,
  subscribeInputSchema,
  TooManyCalls,
  unsubscribeInputSchema,
} from "./eventCalls";
import {
  EVENT_TYPES,
  eventNamed,
  type EventReads,
  EVENTS_PAGE,
  NoSuchThing,
} from "./eventTypes";
import type { Message, ModernAnswer } from "./modernMessage";

/**
 * MCP Events (the `io.modelcontextprotocol/events` extension). An agent asks
 * on its own cursor, or gives an address and is called there. ChatGPT only
 * does the second.
 */
export const EVENTS_EXTENSION = "io.modelcontextprotocol/events";

/** The jobs and events lists are refreshed daily; half an hour is plenty. */
const NEXT_POLL_MS = 30 * 60 * 1000;

const NOT_FOUND = -32023;
const FORBIDDEN = -32024;
const TOO_MANY = -32025;
const UNSUPPORTED = -32026;
const CALLBACK_REFUSED = -32027;
const INVALID_PARAMS = -32602;
const INTERNAL_ERROR = -32603;

export interface EventHost extends EventReads {
  /** Keeping and stopping calls to this agent's own address; null when its key can't have them. */
  readonly calls: EventCallsPort | null;
}

const error = (
  code: number,
  message: string,
  data?: Record<string, string>,
): ModernAnswer => ({ error: { code, message, data } });

const pollSchema = z.object({
  name: z.string(),
  arguments: z.record(z.string(), z.json()).optional(),
  cursor: z.string().nullish(),
  maxAgeMs: z.number().int().min(0).optional(),
  maxEvents: z.number().int().min(1).optional(),
});

function listEvents(host: EventHost): ModernAnswer {
  return {
    result: {
      events: EVENT_TYPES.filter((type) => type.open(host)).map(
        ({ name, title, description, inputSchema, payloadSchema }) => ({
          name,
          title,
          description,
          delivery: ["poll", "webhook"],
          inputSchema,
          payloadSchema,
        }),
      ),
    },
  };
}

const noEvent = (name: string) =>
  error(NOT_FOUND, `No event is called ${name}`, { kind: "event" });

/** What went wrong, in the extension's own codes; anything unknown is ours. */
function failed(cause: unknown, doing: string): ModernAnswer {
  if (cause instanceof NoSuchThing) {
    return error(NOT_FOUND, cause.message);
  }
  if (cause instanceof CallbackRefused) {
    return error(CALLBACK_REFUSED, cause.message, { reason: cause.reason });
  }
  if (cause instanceof TooManyCalls) {
    return error(TOO_MANY, cause.message);
  }
  console.error(
    `[mcp-events] ${doing} failed`,
    cause instanceof Error ? cause.name : "UnknownError",
  );
  return error(
    INTERNAL_ERROR,
    "Couldn't read what is new. Ask again with the same cursor.",
  );
}

async function pollEvents(
  params: Message["params"],
  host: EventHost,
): Promise<ModernAnswer> {
  const poll = pollSchema.safeParse(params);
  if (!poll.success) {
    return error(INVALID_PARAMS, z.prettifyError(poll.error));
  }
  const { name, cursor, maxAgeMs, maxEvents } = poll.data;
  const type = eventNamed(name, host);
  if (!type) {
    return noEvent(name);
  }
  const asked = type.ask(poll.data.arguments ?? {});
  if ("invalid" in asked) {
    return error(INVALID_PARAMS, asked.invalid);
  }
  try {
    const page = await asked.read(host, {
      cursor: cursor ?? null,
      limit: Math.min(maxEvents ?? EVENTS_PAGE, EVENTS_PAGE),
      maxAgeMs,
    });
    return {
      result: {
        events: [...page.events],
        cursor: page.cursor,
        truncated: page.truncated,
        hasMore: page.hasMore,
        nextPollMs: NEXT_POLL_MS,
      },
    };
  } catch (cause) {
    return failed(cause, "poll");
  }
}

const NO_CALLS =
  "This key can't be called back. Connect by signing in, or with an agent key; or poll with events/poll.";

async function subscribe(
  params: Message["params"],
  host: EventHost,
): Promise<ModernAnswer> {
  const input = subscribeInputSchema.safeParse(params);
  if (!input.success) {
    return error(INVALID_PARAMS, z.prettifyError(input.error));
  }
  const type = eventNamed(input.data.name, host);
  if (!type) {
    return noEvent(input.data.name);
  }
  const asked = type.ask(input.data.arguments);
  if ("invalid" in asked) {
    return error(INVALID_PARAMS, asked.invalid);
  }
  if (!host.calls) {
    return error(FORBIDDEN, NO_CALLS);
  }
  try {
    return {
      result: {
        ...(await host.calls.keep(input.data, (query) =>
          asked.read(host, query),
        )),
      },
    };
  } catch (cause) {
    return failed(cause, "subscribe");
  }
}

async function unsubscribe(
  params: Message["params"],
  host: EventHost,
): Promise<ModernAnswer> {
  const input = unsubscribeInputSchema.safeParse(params);
  if (!input.success) {
    return error(INVALID_PARAMS, z.prettifyError(input.error));
  }
  try {
    // One already stopped, or never kept, is stopped: asking twice is fine.
    await host.calls?.stop(input.data);
    return { result: {} };
  } catch (cause) {
    return failed(cause, "unsubscribe");
  }
}

/** Methods about one event, whose name the `Mcp-Name` header repeats. */
export const NAMED_EVENT_METHODS: readonly string[] = [
  "events/poll",
  "events/subscribe",
  "events/unsubscribe",
  "events/stream",
];

/** The answer to an `events/*` request, or null for a method that isn't one. */
export async function answerEvents(
  method: string,
  params: Message["params"],
  host: EventHost,
): Promise<ModernAnswer | null> {
  switch (method) {
    case "events/list":
      return listEvents(host);
    case "events/poll":
      return host.mayRead
        ? pollEvents(params, host)
        : error(FORBIDDEN, "This key may not read");
    case "events/subscribe":
      return host.mayRead
        ? subscribe(params, host)
        : error(FORBIDDEN, "This key may not read");
    case "events/unsubscribe":
      return unsubscribe(params, host);
    case "events/stream":
      return error(
        UNSUPPORTED,
        "Events here are polled or sent to your address: use events/poll or events/subscribe",
        { feature: "deliveryMode", value: "push" },
      );
    default:
      return null;
  }
}

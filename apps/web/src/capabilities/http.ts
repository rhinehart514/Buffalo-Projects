import { z } from "zod";

import { WaitsForYes } from "@/kernel/asks";
import { CannotCall, type Capability } from "@/kernel/contract";
import { readJson, type Json, type JsonObject } from "@/kernel/json";
import type { Answer, Asked, Kernel } from "@/kernel/kernel";
import { plain, fieldsOf } from "@/kernel/shape";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { httpResponse, jsonResponse } from "@/lib/http/response";
import { RecordRuleBroken } from "@/projectRecord/core";
import { RECORD_ERROR_STATUS } from "@/projectRecord/http";

/** An address only holds text, so each value is read as its field's type. */
function readValue(schema: z.core.$ZodType, text: string): Json {
  const field = plain(schema);
  if (field instanceof z.ZodNumber) {
    return text.trim() === "" ? Number.NaN : Number(text);
  }
  if (field instanceof z.ZodBoolean) {
    return text === "true" ? true : text === "false" ? false : text;
  }
  if (field instanceof z.ZodString || field instanceof z.ZodEnum) {
    return text;
  }
  return readJson(text) ?? text;
}

/** A list of set choices (topic=tech,startups) is easy to write in an address. */
function listOfChoices(schema: z.core.$ZodType): boolean {
  const field = plain(schema);
  return (
    field instanceof z.ZodArray && plain(field.element) instanceof z.ZodEnum
  );
}

/** Said more than once or between commas; an empty one says nothing. */
function choices(texts: readonly string[]): string[] {
  return texts
    .flatMap((text) => text.split(","))
    .map((text) => text.trim())
    .filter(Boolean);
}

/** Parameters about the answer rather than the question. */
const ASKED_FOR = new Set(["via", "with", "live"]);

function inputFrom(
  capability: Capability,
  params: URLSearchParams,
  also: Readonly<Record<string, string>>,
): JsonObject {
  const input: JsonObject = {};
  // A short name wins over the long one it stands for, wherever each sits.
  const keys = [...new Set(params.keys())].sort(
    (a, b) => Number(Object.hasOwn(also, b)) - Number(Object.hasOwn(also, a)),
  );
  for (const key of keys) {
    if (ASKED_FOR.has(key)) {
      continue;
    }
    const name = also[key] ?? key;
    const field = fieldsOf(capability.input)[name];
    if (!field) {
      throw new CannotCall("input", `Unknown parameter: ${key}`);
    }
    const [first = "", ...more] = params.getAll(key);
    const list = listOfChoices(field) ? choices([first, ...more]) : null;
    if (list?.length !== 0) {
      input[name] ??= list ?? readValue(field, first);
    }
  }
  return input;
}

const STATUS = {
  unknown: 404,
  missing: 404,
  input: 400,
  nested: 400,
  "sign-in": 401,
  refused: 403,
  "too-many": 429,
  unavailable: 503,
} as const;
const NEVER_STORED = { "Cache-Control": CACHE_CONTROL.noStore };

/** Runs it, and says an error a caller can act on as an answer. */
export async function answering(
  work: () => Promise<Response>,
): Promise<Response> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof WaitsForYes) {
      return jsonResponse(
        { waits: error.waits },
        { status: 202, headers: NEVER_STORED },
      );
    }
    if (error instanceof RecordRuleBroken) {
      return jsonResponse(
        { error: error.message },
        { status: RECORD_ERROR_STATUS[error.code], headers: NEVER_STORED },
      );
    }
    if (error instanceof CannotCall) {
      return jsonResponse(
        { error: error.message },
        { status: STATUS[error.kind], headers: NEVER_STORED },
      );
    }
    throw error;
  }
}

/** The page of whoever may say yes sends their key here, never in an address. */
export const OWNER_KEY_HEADER = "x-owner-key";

function askedFrom(request: Request): Asked {
  const key = request.headers.get(OWNER_KEY_HEADER);
  const extras = new URL(request.url).searchParams.get("with");
  return { key: key ?? undefined, with: extras?.split(",") };
}

/** `added` and `did` are beside the answer, and only there when they are set. */
const body = ({ output, added, did }: Answer) => ({ ...output, added, did });

/** GET for any capability that only reads: its input as parameters. */
export function getCapability(
  kernel: Kernel,
  name: string,
  request: Request,
  /** Other names a parameter goes by, such as q for query. */
  also: Readonly<Record<string, string>> = {},
): Promise<Response> {
  return answering(async () => {
    const capability = kernel.get(name);
    const input = capability
      ? inputFrom(capability, new URL(request.url).searchParams, also)
      : {};
    if (capability && new URL(request.url).searchParams.has("live")) {
      return watchCapability(kernel, name, input, request);
    }
    if (capability && capability.effect !== "reads") {
      throw new CannotCall("refused", `${name} changes something: use POST.`);
    }
    const answer = await kernel.callByName(name, input, askedFrom(request));
    return jsonResponse(body(answer), {
      // Read from outside just now, a source may have been down; see `keepable`.
      headers:
        capability?.needs || !answer.keepable
          ? NEVER_STORED
          : {
              "Cache-Control":
                "public, max-age=30, s-maxage=300, must-revalidate",
              Vary: "Accept",
            },
    });
  });
}

/** POST for any capability: its input as JSON. */
export function postCapability(
  kernel: Kernel,
  name: string,
  request: Request,
): Promise<Response> {
  return answering(async () => {
    const text = await request.text();
    if (text.length > MOST_SENT) {
      throw new CannotCall("input", "That is too much to send at once.");
    }
    const answer = await kernel.callByName(
      name,
      readBody(text),
      askedFrom(request),
    );
    return jsonResponse(body(answer), { headers: NEVER_STORED });
  });
}
const MOST_SENT = 64_000;

export function readBody(text: string): Json {
  const body = readJson(text || "{}");
  if (body === null) {
    throw new CannotCall("input", "Send JSON.");
  }
  return body;
}

const BEAT_MS = 20_000;
/** A server takes 80 requests at once; watching must never use them all. */
const MOST_STREAMING = 30;
/** Ended before Cloud Run would cut it, and the page comes back (client.ts). */
const LONGEST_MS = 4 * 60 * 1000;
let streaming = 0;

/** Sends what `read` gives now, and again each time `watch` says it changed. */
export function liveResponse(
  request: Request,
  read: () => Promise<object>,
  watch: (changed: () => void, lost: () => void) => () => void,
): Response {
  if (streaming >= MOST_STREAMING) {
    throw new CannotCall("unavailable", "Too many are watching. Ask again.");
  }
  streaming += 1;
  const encoder = new TextEncoder();
  let stop = () => undefined as void;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      let sending: Promise<void> = Promise.resolve();
      const send = () => {
        sending = sending.then(async () => {
          if (open) {
            const text = JSON.stringify(await read());
            controller.enqueue(encoder.encode(`data: ${text}\n\n`));
          }
        });
        sending.catch((error: Error) => {
          stop();
          controller.error(error);
        });
      };
      const end = () => {
        if (open) {
          stop();
          controller.close();
        }
      };
      const unwatch = watch(send, end);
      const last = setTimeout(end, LONGEST_MS);
      const beat = setInterval(
        () => controller.enqueue(encoder.encode(": still here\n\n")),
        BEAT_MS,
      );
      stop = () => {
        if (!open) {
          return;
        }
        open = false;
        streaming -= 1;
        clearInterval(beat);
        clearTimeout(last);
        unwatch();
      };
      request.signal.addEventListener("abort", end);
      send();
      await sending;
    },
    cancel: () => stop(),
  });
  return httpResponse(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

/** The same answer, sent again each time it changes. */
function watchCapability(
  kernel: Kernel,
  name: string,
  input: JsonObject,
  request: Request,
): Response {
  // Asked now, so a capability with nothing to watch says so as an error.
  const probe = kernel.watch(name, input, () => undefined);
  if (!probe) {
    throw new CannotCall("refused", `${name} has nothing to watch.`);
  }
  probe();
  return liveResponse(
    request,
    async () => body(await kernel.callByName(name, input)),
    (changed, lost) =>
      kernel.watch(name, input, changed, lost) ?? (() => undefined),
  );
}

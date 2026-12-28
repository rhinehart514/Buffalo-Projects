import { z } from "zod";

import { WaitsForYes } from "@/kernel/asks";
import { CannotCall, type Capability } from "@/kernel/contract";
import type { Answer, Asked, Kernel } from "@/kernel/kernel";
import { plain, shapeOf } from "@/kernel/shape";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { httpResponse, jsonResponse } from "@/lib/http/response";
import { RecordRuleBroken } from "@/projectRecord/core";
import { RECORD_ERROR_STATUS } from "@/projectRecord/http";

/** An address only holds text, so each value is read as its field's type. */
const asJson = z.json();

function readValue(
  schema: z.core.$ZodType,
  text: string,
): z.core.util.JSONType {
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
  try {
    return asJson.parse(JSON.parse(text));
  } catch {
    return text;
  }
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
): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  // A short name wins over the long one it stands for, wherever each sits.
  const keys = [...new Set(params.keys())].sort(
    (a, b) => Number(Object.hasOwn(also, b)) - Number(Object.hasOwn(also, a)),
  );
  for (const key of keys) {
    if (ASKED_FOR.has(key)) {
      continue;
    }
    const name = also[key] ?? key;
    const field = shapeOf(capability.input)[name];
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

/** An error a caller can act on, as an answer; anything else is thrown on. */
export function refusal(error: unknown): Response {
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

/** The page of whoever may say yes sends their key here, never in an address. */
export const OWNER_KEY_HEADER = "x-owner-key";

function askedFrom(request: Request): Asked {
  const key = request.headers.get(OWNER_KEY_HEADER);
  const extras = new URL(request.url).searchParams.get("with");
  return {
    ...(key ? { key } : {}),
    ...(extras ? { with: extras.split(",") } : {}),
  };
}

const body = ({ output, added }: Answer) =>
  added ? { ...output, added } : output;

/** GET for any capability that only reads: its input as parameters. */
export async function getCapability(
  kernel: Kernel,
  name: string,
  request: Request,
  /** Other names a parameter goes by, such as q for query. */
  also: Readonly<Record<string, string>> = {},
): Promise<Response> {
  try {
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
      headers: capability?.needs
        ? NEVER_STORED
        : {
            "Cache-Control":
              "public, max-age=30, s-maxage=300, must-revalidate",
            Vary: "Accept",
          },
    });
  } catch (error) {
    return refusal(error);
  }
}

/** POST for any capability: its input as JSON. */
export async function postCapability(
  kernel: Kernel,
  name: string,
  request: Request,
): Promise<Response> {
  try {
    const text = await request.text();
    if (text.length > MOST_SENT) {
      throw new CannotCall("input", "That is too much to send at once.");
    }
    const answer = await kernel.callByName(
      name,
      readJson(text),
      askedFrom(request),
    );
    return jsonResponse(body(answer), { headers: NEVER_STORED });
  } catch (error) {
    return refusal(error);
  }
}
const MOST_SENT = 64_000;

export function readJson(text: string): z.core.util.JSONType {
  try {
    return asJson.parse(JSON.parse(text || "{}"));
  } catch {
    throw new CannotCall("input", "Send JSON.");
  }
}

const BEAT_MS = 20_000;

/** Sends what `read` gives now, and again each time `watch` says it changed. */
export function liveResponse(
  request: Request,
  read: () => Promise<object>,
  watch: (changed: () => void) => () => void,
): Response {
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
        sending.catch((error: unknown) => {
          stop();
          controller.error(error);
        });
      };
      const unwatch = watch(send);
      const beat = setInterval(
        () => controller.enqueue(encoder.encode(": still here\n\n")),
        BEAT_MS,
      );
      stop = () => {
        open = false;
        clearInterval(beat);
        unwatch();
      };
      request.signal.addEventListener("abort", () => {
        if (open) {
          stop();
          controller.close();
        }
      });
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
  input: Record<string, unknown>,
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
    (changed) => kernel.watch(name, input, changed) ?? (() => undefined),
  );
}

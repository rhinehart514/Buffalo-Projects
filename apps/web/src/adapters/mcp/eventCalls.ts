import "server-only";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  eventNamed,
  type EventPage,
  type EventQuery,
  type EventReads,
  NoSuchThing,
} from "./eventTypes";

import { fetchPublic, type PublicNetwork } from "@/lib/http/publicFetch";
import { readRemoteResponseText } from "@/lib/http/responseBody";
import { RECORD_COLLECTIONS } from "@/projectRecord/collectionsStore";
import { open, seal, sealedSchema } from "@/projectRecord/connectors/seal";
import { type ActorGrant, sha256 } from "@/projectRecord/core";
import { grantOfKey } from "@/projectRecord/store";
import { DAY_MS } from "@/time/duration";

/*
 * Calls to an agent's own address when something is new, signed the Standard
 * Webhooks way with the secret that agent chose. An address is only kept once
 * it answers a challenge, every call checks the key again, and a call goes
 * nowhere but the address given: never a private one, never a redirect.
 */

/** How long one lasts before the agent's app asks again; it does so on its own. */
const LONGEST_MS = 7 * DAY_MS;
/** Kept at once for one person, over all their agents. */
const PER_PERSON = 20;
/** An address that fails this long is dropped; its app asks again when it is back. */
const FAILING_MS = 3 * DAY_MS;
const CALL_TIMEOUT_MS = 10_000;
const CALL_BYTES = 256 * 1024;

const secretSchema = z
  .string()
  .regex(/^whsec_[A-Za-z0-9+/]+={0,2}$/u, "Send whsec_ and a base64 secret")
  .refine((secret) => {
    const { length } = secretBytes(secret);
    return length >= 24 && length <= 64;
  }, "The secret must be 24 to 64 bytes");

const callbackSchema = z
  .url({ protocol: /^https$/u, error: "Send an https address" })
  .max(2_000);
const argumentsSchema = z.record(z.string(), z.json()).default({});
type Json = z.infer<ReturnType<typeof z.json>>;

export const subscribeInputSchema = z.object({
  name: z.string().max(64),
  arguments: argumentsSchema,
  delivery: z.object({
    mode: z.literal("webhook"),
    url: callbackSchema,
    secret: secretSchema,
  }),
  cursor: z.string().max(100_000).nullish(),
  ttlMs: z.number().int().min(1).nullish(),
  maxAgeMs: z.number().int().min(0).nullish(),
});
export const unsubscribeInputSchema = z.object({
  name: z.string().max(64),
  arguments: argumentsSchema,
  delivery: z.object({ url: callbackSchema }),
});
type SubscribeInput = z.output<typeof subscribeInputSchema>;
type UnsubscribeInput = z.output<typeof unsubscribeInputSchema>;

const callSchema = z.object({
  id: z.string(),
  uid: z.string(),
  keyId: z.string(),
  /** The project it is about, so it goes when the project does. */
  projectId: z.string().nullable(),
  name: z.string(),
  /** As JSON: the store doesn't keep every shape an argument can have. */
  arguments: z.string(),
  url: z.string(),
  secret: sealedSchema,
  cursor: z.string(),
  maxAgeMs: z.number().nullable(),
  refreshBefore: z.string(),
  triedAt: z.string(),
  failingSince: z.string().nullable(),
});
type EventCall = z.infer<typeof callSchema>;

/** The address didn't prove it asked for this. */
export class CallbackRefused extends Error {
  override name = "CallbackRefused";
  constructor(readonly reason: string) {
    super(
      "That address didn't answer the check, so nothing will be sent there",
    );
  }
}
export class TooManyCalls extends Error {
  override name = "TooManyCalls";
}

export interface EventCallsPort {
  readonly keep: (
    input: SubscribeInput,
    read: (query: EventQuery) => Promise<EventPage>,
  ) => Promise<{
    id: string;
    refreshBefore: string;
    cursor: string;
    truncated: boolean;
  }>;
  readonly stop: (input: UnsubscribeInput) => Promise<void>;
}

const calls = (db: Firestore) => db.collection(RECORD_COLLECTIONS.eventCalls);

/** The same JSON whatever order its keys came in. */
const inOrder = (value: Json): Json =>
  Array.isArray(value)
    ? value.map(inOrder)
    : value instanceof Object
      ? Object.fromEntries(
          Object.entries(value)
            .sort(([a], [b]) => (a < b ? -1 : 1))
            .map(([key, held]) => [key, inOrder(held)]),
        )
      : value;

const callId = (
  uid: string,
  { name, arguments: args, delivery }: UnsubscribeInput,
) =>
  `sub_${sha256(JSON.stringify(inOrder([uid, delivery.url, name, args]))).slice(0, 32)}`;

function secretBytes(secret: string): Buffer {
  return Buffer.from(secret.slice("whsec_".length), "base64");
}

/** One signed POST; null when it couldn't be made or was refused by our own rules. */
async function post(
  to: { id: string; url: string; secret: string },
  message: { id: string; body: string },
  network: PublicNetwork,
): Promise<Response | null> {
  const sentAt = String(Math.floor(Date.now() / 1000));
  const signature = createHmac("sha256", secretBytes(to.secret))
    .update(`${message.id}.${sentAt}.${message.body}`)
    .digest("base64");
  return fetchPublic(
    to.url,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "BuffaloProjects-Events/1.0",
        "webhook-id": message.id,
        "webhook-timestamp": sentAt,
        "webhook-signature": `v1,${signature}`,
        "X-MCP-Subscription-Id": to.id,
      },
      signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    },
    {
      ...network,
      body: message.body,
      allowHop: ({ protocol }) => protocol === "https:",
    },
  );
}

const challengeSchema = z.object({ challenge: z.string() });

/** Asks the address to repeat a one-time word, so nobody signs up a stranger's. */
async function proveCallback(
  to: { id: string; url: string; secret: string },
  network: PublicNetwork,
): Promise<void> {
  const challenge = randomBytes(24).toString("base64url");
  const response = await post(
    to,
    {
      id: `msg_verification_${randomBytes(12).toString("hex")}`,
      body: JSON.stringify({ type: "verification", challenge }),
    },
    network,
  );
  if (!response) {
    throw new CallbackRefused("connection_refused");
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw new CallbackRefused(response.status >= 500 ? "http_5xx" : "http_4xx");
  }
  const text = await readRemoteResponseText(response, 4_096);
  let said: string | undefined;
  try {
    said = challengeSchema.safeParse(JSON.parse(text ?? "")).data?.challenge;
  } catch {
    // Not JSON: it didn't repeat the word.
  }
  if (
    said?.length !== challenge.length ||
    !timingSafeEqual(Buffer.from(said), Buffer.from(challenge))
  ) {
    throw new CallbackRefused("challenge_failed");
  }
}

const projectSchema = z.object({ project: z.string() });

/** Keeping and stopping calls for the agent behind one key. */
export function eventCallsFor(
  db: Firestore,
  grant: ActorGrant,
  now: Date,
  network: PublicNetwork = {},
): EventCallsPort | null {
  const { actor, principalId: uid } = grant;
  if (actor.kind !== "agent") {
    return null;
  }
  return {
    keep: async (input, read) => {
      // An account key has no record to check again later, so it can only poll.
      if (!(await grantOfKey(db, actor.keyId))) {
        throw new NoSuchThing(
          "Connect by signing in, or with an agent key, to be called back",
        );
      }
      const id = callId(uid, input);
      const ref = calls(db).doc(id);
      const { url, secret } = input.delivery;
      const held = callSchema.safeParse((await ref.get()).data()).data;
      const live = held && held.refreshBefore > now.toISOString() ? held : null;
      // Reading once proves the arguments reach something, and says where "now" is.
      const page = await read({
        cursor: live?.cursor ?? input.cursor ?? null,
        limit: 1,
        maxAgeMs: input.maxAgeMs ?? undefined,
      });
      if (!live) {
        const theirs = await calls(db).where("uid", "==", uid).get();
        const others = theirs.docs.filter(
          (doc) =>
            doc.id !== id &&
            String(doc.get("refreshBefore")) > now.toISOString(),
        );
        if (others.length >= PER_PERSON) {
          throw new TooManyCalls(
            `At most ${PER_PERSON} at a time: stop one with events/unsubscribe`,
          );
        }
        await proveCallback({ id, url, secret }, network);
      }
      // What was waiting at the cursor given is sent, not skipped.
      const cursor = live?.cursor ?? input.cursor ?? page.cursor;
      const refreshBefore = new Date(
        now.getTime() + Math.min(input.ttlMs ?? LONGEST_MS, LONGEST_MS),
      ).toISOString();
      const kept: Omit<EventCall, "cursor" | "triedAt" | "failingSince"> = {
        id,
        uid,
        keyId: actor.keyId,
        projectId:
          projectSchema.safeParse(input.arguments).data?.project ?? null,
        name: input.name,
        arguments: JSON.stringify(input.arguments),
        url,
        secret: seal(secret, uid, id),
        maxAgeMs: input.maxAgeMs ?? null,
        refreshBefore,
      };
      // A live one keeps its place: a run may have moved it since it was read.
      await (live
        ? ref.update({ ...kept })
        : ref.set({
            ...kept,
            cursor,
            triedAt: now.toISOString(),
            failingSince: null,
          } satisfies EventCall));
      return { id, refreshBefore, cursor, truncated: page.truncated };
    },
    stop: async (input) => {
      await calls(db).doc(callId(uid, input)).delete();
    },
  };
}

/** Events one address is sent in a run; the rest follow in the next. */
const PER_RUN = 10;
const AT_ONCE = 4;
const RUN_BUDGET_MS = 60_000;

type CallOutcome = "sent" | "nothing-new" | "failed" | "dropped";

/** Sends one address what is new. Its place moves only past what it took. */
async function callOne(
  db: Firestore,
  call: EventCall,
  readsFor: (grant: ActorGrant) => EventReads,
  now: Date,
  deadline: number,
  network: PublicNetwork,
): Promise<{ outcome: CallOutcome; events: number }> {
  const ref = calls(db).doc(call.id);
  const drop = async () => {
    await ref.delete();
    return { outcome: "dropped", events: 0 } as const;
  };
  const grant = await grantOfKey(db, call.keyId);
  if (
    !grant ||
    grant.principalId !== call.uid ||
    call.refreshBefore <= now.toISOString()
  ) {
    return drop();
  }
  const reads = readsFor(grant);
  const asked = eventNamed(call.name, reads)?.ask(
    argumentsSchema.parse(JSON.parse(call.arguments)),
  );
  if (!reads.mayRead || !asked || "invalid" in asked) {
    return drop();
  }
  const secret = open(call.secret, call.uid, call.id);
  let { cursor } = call;
  let events = 0;
  let failing = false;
  try {
    for (let hasMore = true; hasMore && events < PER_RUN; ) {
      const page = await asked.read(reads, {
        cursor,
        limit: 1,
        maxAgeMs: call.maxAgeMs ?? undefined,
      });
      const [event] = page.events;
      if (event) {
        const body = JSON.stringify({ ...event, cursor: page.cursor });
        // One too big to send would block all that follow it.
        if (Buffer.byteLength(body) <= CALL_BYTES) {
          const response = await post(
            { id: call.id, url: call.url, secret },
            { id: event.eventId, body },
            network,
          );
          await response?.body?.cancel().catch(() => undefined);
          // 410 and 413 say this one will never be taken, not that they want no more.
          if (!response?.ok && ![410, 413].includes(response?.status ?? 0)) {
            failing = true;
            break;
          }
          events += 1;
        }
      }
      cursor = page.cursor;
      hasMore = page.hasMore && Date.now() < deadline;
    }
  } catch (error) {
    if (error instanceof NoSuchThing) {
      return drop();
    }
    // What it already took isn't sent again.
    await ref
      .update({ cursor, triedAt: now.toISOString() })
      .catch(() => undefined);
    throw error;
  }
  const failingSince = failing
    ? (call.failingSince ?? now.toISOString())
    : null;
  if (failingSince && now.getTime() - Date.parse(failingSince) > FAILING_MS) {
    return drop();
  }
  // update() fails on one stopped meanwhile, so it stays stopped.
  await ref
    .update({ cursor, triedAt: now.toISOString(), failingSince })
    .catch(() => undefined);
  return {
    outcome: failing ? "failed" : events ? "sent" : "nothing-new",
    events,
  };
}

/** Calls everyone who asked to be, longest waiting first. Answers counts only. */
export async function sendEventCalls(
  db: Firestore,
  readsFor: (grant: ActorGrant) => EventReads,
  now: Date,
  network: PublicNetwork = {},
): Promise<{ events: number; outcomes: Partial<Record<CallOutcome, number>> }> {
  const deadline = Date.now() + RUN_BUDGET_MS;
  const snap = await calls(db).orderBy("triedAt", "asc").limit(400).get();
  const waiting = [...snap.docs];
  const outcomes: Partial<Record<CallOutcome, number>> = {};
  let events = 0;
  const work = async () => {
    for (
      let doc = waiting.shift();
      doc && Date.now() < deadline;
      doc = waiting.shift()
    ) {
      const call = callSchema.safeParse(doc.data());
      let outcome: CallOutcome = "failed";
      if (!call.success) {
        await doc.ref.delete();
        outcome = "dropped";
      } else {
        try {
          const done = await callOne(
            db,
            call.data,
            readsFor,
            now,
            deadline,
            network,
          );
          ({ outcome } = done);
          events += done.events;
        } catch (error) {
          console.error(
            "[mcp-events] call failed",
            error instanceof Error ? error.name : "UnknownError",
          );
        }
      }
      outcomes[outcome] = (outcomes[outcome] ?? 0) + 1;
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  return { events, outcomes };
}

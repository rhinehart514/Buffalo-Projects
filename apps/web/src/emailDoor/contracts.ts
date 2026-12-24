// Email door: one email is the whole way in. A visitor types their email where
// they are acting (a role, an event, an alert, a cohort), we send one sign-in
// link, and opening it signs them in, creates their account if it is new, and
// finishes the thing they asked for. Client-safe; the store is server-only.

import { z } from "zod";

import { authReturnPath } from "@/lib/authReturnPath";

/**
 * A same-site path, so a stored return link can never leave the product.
 * `authReturnPath` is the one check for where sign-in may send someone: it
 * refuses `//host`, `/\\host`, encoded variants and auth loops.
 */
export const doorPathSchema = z
  .string()
  .max(300)
  .refine((value) => authReturnPath(value) === value, {
    message: "Must be a path on this site",
  });

/**
 * What the person asked for when they typed their email. Each kind is owned
 * by its module, which validates `payload` with its own schema; the kinds are
 * listed in `composition/emailDoor.ts`. "account" means nothing beyond
 * signing in.
 */
export const doorIntentSchema = z.object({
  kind: z.string().trim().min(1).max(40),
  payload: z.unknown(),
});
export type DoorIntent = z.infer<typeof doorIntentSchema>;

export const requestDoorInputSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  intent: doorIntentSchema.default({ kind: "account", payload: null }),
  /** Where the person lands once the link is opened. */
  returnTo: doorPathSchema.default("/app"),
  /** Honeypot; must stay empty. */
  website: z.string().max(0).optional(),
});
export type RequestDoorInput = z.input<typeof requestDoorInputSchema>;

export type RequestDoorResult =
  | { status: "sent"; email: string }
  | { status: "error"; message: string };

/** Request ids are 24 url-safe characters; anything else is not ours. */
export const doorIdSchema = z.string().regex(/^[A-Za-z0-9_-]{20,64}$/u);

export const completeDoorInputSchema = z.object({ door: doorIdSchema });

export type CompleteDoorResult =
  | {
      status: "done";
      returnTo: string;
      /** One line for the dark Say, or null when the door only signed in. */
      said: string | null;
    }
  | { status: "expired" }
  | { status: "error"; message: string };

/** localStorage key holding the address a link was requested for. */
export const DOOR_EMAIL_STORAGE_KEY = "bp.door.email";
/** How long a sign-in link works. */
export const DOOR_LINK_LIFETIME_MS = 60 * 60 * 1000;

/** sessionStorage key carrying the Say line across the redirect to returnTo. */
export const DOOR_SAID_STORAGE_KEY = "bp.door.said";

/** Who opened the link: the signed-in person a door intent finishes for. */
export interface DoorIntentContext {
  uid: string;
  email: string;
}

/**
 * What finishing one intent does, run server-side.
 * Idempotent. `returnTo` lands the person somewhere other than the page the
 * link was asked for on, once what they asked for has an address of its own.
 */
export type DoorIntentHandler = (
  payload: DoorIntent["payload"],
  context: DoorIntentContext,
) => Promise<{ said: string; returnTo?: string } | void>;

export interface DoorIntentDefinition {
  readonly finish: DoorIntentHandler;
  /**
   * A fixed phrase that finishes "Your link to ...", or null for the plain
   * subject. Never built from visitor input: a stranger's words must not
   * headline an inbox.
   */
  readonly phrase: string | null;
}

/** One kind of intent, declared once by the module that owns it. */
export interface DoorDeclaration {
  readonly kind: string;
  readonly phrase: DoorIntentDefinition["phrase"];
  readonly payload: z.ZodType;
}

/**
 * What a page hands `EmailDoorField`. Name the declaration as the type, so
 * the page is checked against its schema without downloading it.
 */
export function doorIntent<Door extends DoorDeclaration>(
  kind: Door["kind"],
  payload: z.input<Door["payload"]>,
): DoorIntent {
  return { kind, payload };
}

/** The handler for a declared intent: reads the payload, then finishes it. */
export function doorHandler<Payload extends z.ZodType>(
  door: { readonly payload: Payload },
  finish: (
    payload: z.output<Payload>,
    context: DoorIntentContext,
  ) => ReturnType<DoorIntentHandler>,
): DoorIntentHandler {
  return async (payload, context) =>
    finish(await door.payload.parseAsync(payload), context);
}

/** Every kind of intent the door finishes. */
export type DoorIntents = ReadonlyMap<string, DoorIntentDefinition>;

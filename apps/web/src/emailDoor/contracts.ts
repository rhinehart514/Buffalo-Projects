// Email door: one email is the whole way in. A visitor types their email where
// they are acting (a role, an event, an alert, a cohort), we send one sign-in
// link, and opening it signs them in, creates their account if it is new, and
// finishes the thing they asked for. Client-safe; the store is server-only.

import { z } from "zod";

import { authReturnPath } from "@/lib/authReturnPath";
import { LEFT_IN_BROWSER } from "@/services/http/pagePerson";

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
 * by its module, which declares its payload, email phrase and handler together
 * (`defineDoor`); `composition/emailDoor.ts` lists the doors.
 */
export const doorIntentSchema = z.object({
  kind: z.string().trim().min(1).max(40),
  payload: z.unknown(),
});
export type DoorIntent = z.infer<typeof doorIntentSchema>;

/** Nothing beyond signing in. */
export const accountDoor = defineDoor({
  kind: "account",
  phrase: null,
  payload: z.unknown(),
  finish: () => Promise.resolve(),
});

export const requestDoorInputSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  intent: doorIntentSchema.default({ kind: accountDoor.kind, payload: null }),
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
export const DOOR_EMAIL_STORAGE_KEY = LEFT_IN_BROWSER.doorEmail;
/** How long a sign-in link works. */
export const DOOR_LINK_LIFETIME_MS = 60 * 60 * 1000;

/** sessionStorage key carrying the Say line across the redirect to returnTo. */
export const DOOR_SAID_STORAGE_KEY = LEFT_IN_BROWSER.doorSaid;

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

/**
 * One kind of intent as a page may name it: safe to import where the handler,
 * which runs server-side, is not.
 */
export interface DoorDeclaration<
  Kind extends string = string,
  Payload extends z.ZodType = z.ZodType,
> {
  readonly kind: Kind;
  /**
   * A fixed phrase that finishes "Your link to ...", or null for the plain
   * subject. Never built from visitor input: a stranger's words must not
   * headline an inbox.
   */
  readonly phrase: string | null;
  readonly payload: Payload;
}

/** One kind of intent, declared once by the module that finishes it. */
export interface Door<
  Kind extends string = string,
  Payload extends z.ZodType = z.ZodType,
> extends DoorDeclaration<Kind, Payload> {
  readonly finish: DoorIntentHandler;
}

export function defineDoor<
  const Kind extends string,
  Payload extends z.ZodType,
>({
  kind,
  phrase,
  payload,
  finish,
  unreadable,
}: DoorDeclaration<Kind, Payload> & {
  readonly finish: (
    payload: z.output<Payload>,
    context: DoorIntentContext,
  ) => ReturnType<DoorIntentHandler>;
  /** Said when the payload can't be read. Without it the link fails, and can be tried again. */
  readonly unreadable?: string;
}): Door<Kind, Payload> {
  return {
    kind,
    phrase,
    payload,
    finish: async (stored, context) => {
      const parsed = await payload.safeParseAsync(stored);
      if (parsed.success) {
        return finish(parsed.data, context);
      }
      if (unreadable === undefined) {
        throw parsed.error;
      }
      return { said: unreadable };
    },
  };
}

/**
 * What a page hands `EmailDoorField`. Name the door as the type
 * (`doorIntent<typeof alertDoor>`), so the page is checked against the kind
 * and payload the server finishes without downloading either.
 */
export function doorIntent<Named extends DoorDeclaration>(
  kind: Named["kind"],
  payload: z.input<Named["payload"]>,
): DoorIntent {
  return { kind, payload };
}

/** Every kind of intent the door finishes, by its kind. */
export type DoorIntents = ReadonlyMap<string, Pick<Door, "phrase" | "finish">>;

export function doorIntents(doors: readonly Door[]): DoorIntents {
  return new Map(doors.map((door) => [door.kind, door]));
}

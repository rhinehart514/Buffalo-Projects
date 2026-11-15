// Email door: one email is the whole way in. A visitor types their email where
// they are acting (a role, an event, an alert, a cohort), we send one sign-in
// link, and opening it signs them in, creates their account if it is new, and
// finishes the thing they asked for. Client-safe; the store is server-only.
//
// STUB written before parallel work started. The door owner (src/emailDoor)
// fills in behavior; other modules code against these shapes and the
// EmailDoorField props. Change the shapes only in the door branch.

import { z } from "zod";

/** A same-site path, so a stored return link can never leave the product. */
export const doorPathSchema = z
  .string()
  .max(300)
  .regex(/^\/(?!\/)/u, "Must be a path on this site");

/**
 * What the person asked for when they typed their email. Each kind is owned
 * by its module, which validates `payload` with its own schema and registers a
 * handler in `intents.ts`. "account" means nothing beyond signing in.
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

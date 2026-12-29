import { z } from "zod";

/**
 * What the new app keeps about one person: what they're working on, what they
 * asked about and answered, in their own words. Private to them. The browser
 * works on it whole, so it is checked for shape and size and stored as text.
 */
const words = z.string().max(4_000);
const short = z.string().max(400);
/** The most one list holds. */
export const THINGS_MOST = 100;
const byKey = <T extends z.ZodType>(value: T) => z.record(short, value);

/** What somebody says it is: something they make or sell, a job they want, an idea, or somebody they need. */
export const trackSchema = z.enum(["make", "sell", "work", "idea", "hire"]);

const thingSchema = z.looseObject({
  id: z.string().regex(/^t\d{1,6}$/u),
  said: words,
  name: short,
  icon: short,
  track: trackSchema,
  have: z.array(short).max(100),
  made: short,
  project: short.optional(),
  kin: short.optional(),
  told: z.boolean().optional(),
});

export const savedStateSchema = z.looseObject({
  log: z.array(z.looseObject({ t: short, at: short, what: words })).max(5_000),
  watch: z.array(z.looseObject({ kind: short, q: short, at: short })).max(200),
  things: z.array(thingSchema).max(THINGS_MOST),
  on: short,
  out: byKey(z.looseObject({ st: short, at: short, title: words, org: short })),
  past: z.array(short).max(5_000),
  me: byKey(words),
  cost: byKey(short),
  saw: short,
  hid: z.array(short).max(5_000).optional(),
  stuck: byKey(words).optional(),
});

/** What one request may carry, and well under one Firestore document. */
export const SAVED_MOST = 250_000;

export const saveRequestSchema = z
  .object({
    /** The revision this was changed from; an older one is refused. */
    from: z.number().int().min(0),
    state: savedStateSchema,
  })
  .strict();

/** One of their projects, as far as this app needs it. */
const ownProjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  line: z.string(),
  /** False once they put it away. */
  active: z.boolean(),
  revision: z.number(),
  repo: z.string().nullable(),
  /** What its connected tools saw happen, newest first. */
  seen: z.array(
    z.object({
      id: z.string(),
      at: z.string(),
      kind: z.enum(["push", "live"]),
      what: z.string(),
      raw: z.string(),
      url: z.string(),
    }),
  ),
});
export type OwnProject = z.infer<typeof ownProjectSchema>;

export type SavedState = z.infer<typeof savedStateSchema>;

export const wholeMineSchema = z.object({
  /** Null until they first save something. */
  state: savedStateSchema.nullable(),
  revision: z.number(),
  projects: z.array(ownProjectSchema),
});
export type WholeMine = z.infer<typeof wholeMineSchema>;

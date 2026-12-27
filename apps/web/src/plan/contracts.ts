import { z } from "zod";

import {
  openingKeySchema,
  openingSchema,
  PRODUCTS,
} from "@/openings/contracts";
import { MAKING_WAYS, pageSourceSchema } from "@/openings/steps/contracts";

/**
 * The way from what someone sells to a first sale here: what has to happen,
 * in what order, how long each office says to allow, and which markets are
 * still open by then. Worked out on each read from quoted rules and the
 * person's own answers, so it changes when either does. Client-safe.
 */
export const PLAN_STATES = ["todo", "waiting", "done", "refused"] as const;

export const planStepSchema = z.object({
  key: openingKeySchema,
  title: z.string(),
  organization: z.string(),
  what: z.string(),
  who: z.string().nullable(),
  cost: z.string().nullable(),
  /** What its office says about how long to allow; null when it doesn't. */
  wait: z.string().nullable(),
  state: z.enum(PLAN_STATES),
  /** Only some people need it, and nothing they've said shows they do. */
  maybe: z.boolean(),
  /** Can be started now: nothing it needs first is still open. */
  ready: z.boolean(),
  askedOn: z.iso.date().nullable(),
  answeredOn: z.iso.date().nullable(),
  note: z.string().nullable(),
  /** The day it was sent, or the first day it could be. */
  from: z.iso.date(),
  /**
   * The day to allow until, from the day it was sent or from today. Null when
   * no office says how long, or it is done.
   */
  allowUntil: z.iso.date().nullable(),
  /** The last day to send it and still sell by the day they want. */
  sendBy: z.iso.date().nullable(),
  applyUrl: z.string().nullable(),
  sources: z.array(pageSourceSchema),
});
export type PlanStep = z.infer<typeof planStepSchema>;

export const planWaySchema = z.object({
  way: z.enum(MAKING_WAYS),
  title: z.string(),
  /** The source's own words when this product can't be made this way. */
  barred: pageSourceSchema.extend({ text: z.string() }).nullable(),
  steps: z.array(planStepSchema),
  /** Allow until this day for every step with a stated time; null when done or none state one. */
  allowUntil: z.iso.date().nullable(),
  /** Steps whose office gives no time, so the day above can't count them. */
  untimed: z.int(),
});
export type PlanWay = z.infer<typeof planWaySchema>;

export const planPlaceSchema = z.object({
  opening: openingSchema,
  /**
   * now: apply today. opens: its window starts later. ask: its page doesn't
   * say. closes-first: it stops taking makers before the steps would be done.
   */
  when: z.enum(["now", "opens", "ask", "closes-first"]),
});
export type PlanPlace = z.infer<typeof planPlaceSchema>;

export const planSchema = z.object({
  product: z.enum(PRODUCTS),
  by: z.iso.date().nullable(),
  ways: z.array(planWaySchema),
  places: z.array(planPlaceSchema),
  /** The one move to make first, and the stated reason it is first. */
  next: z
    .object({ key: openingKeySchema, title: z.string(), why: z.string() })
    .nullable(),
});
export type Plan = z.infer<typeof planSchema>;

/** What someone told us came back from one step or place. */
export interface PlanAnswer {
  readonly key: string;
  readonly askedOn: string;
  readonly said: "yes" | "no" | null;
  readonly answeredOn: string | null;
  readonly note?: string | null | undefined;
}

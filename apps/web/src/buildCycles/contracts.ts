import {
  calendarDaySchema,
  projectReferenceSchema,
  recordFields,
  recordIdSchema,
  revisionInputSchema,
} from "@buffalo/schema";
import { z } from "zod";

export const cycleModeSchema = z.enum([
  "own-project",
  "join-project",
  "contribute",
]);
export const cycleRecordSchema = z
  .object({
    ...recordFields,
    project: projectReferenceSchema,
    mode: cycleModeSchema,
    startedOn: calendarDaySchema,
    durationWeeks: z.literal(12),
    status: z.enum(["running", "paused", "completed", "withdrawn"]),
    pauses: z
      .array(
        z
          .object({
            from: calendarDaySchema,
            through: calendarDaySchema.nullable(),
          })
          .strict(),
      )
      .max(100),
    endedOn: calendarDaySchema.nullable(),
  })
  .strict()
  .refine((cycle) => {
    const open = cycle.pauses.filter((pause) => pause.through === null);
    if ((cycle.status === "paused") !== (open.length === 1)) {
      return false;
    }
    if (open.length > 1) {
      return false;
    }
    if (
      ["completed", "withdrawn"].includes(cycle.status) !==
      (cycle.endedOn !== null)
    ) {
      return false;
    }
    let previousEnd = cycle.startedOn;
    for (const pause of cycle.pauses) {
      if (
        pause.from < previousEnd ||
        (pause.through && pause.through < pause.from)
      ) {
        return false;
      }
      previousEnd = pause.through ?? "9999-12-31";
    }
    return cycle.endedOn === null || cycle.endedOn >= cycle.startedOn;
  }, "Cycle dates or lifecycle are inconsistent");
export type BuildCycle = z.infer<typeof cycleRecordSchema>;

export const cycleCommandSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("start"),
      id: recordIdSchema,
      expectedRevision: z.literal(0),
      project: projectReferenceSchema,
      mode: cycleModeSchema,
    })
    .strict(),
  z
    .object({
      action: z.enum(["pause", "resume", "finish", "withdraw"]),
      id: recordIdSchema,
      expectedRevision: revisionInputSchema,
    })
    .strict(),
]);
export type CycleCommand = z.infer<typeof cycleCommandSchema>;

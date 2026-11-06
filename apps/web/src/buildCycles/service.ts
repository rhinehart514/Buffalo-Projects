import "server-only";

import { z } from "zod";

import { cycleRecordSchema, type CycleCommand } from "./contracts";
import { cycleProgress, transitionCycle } from "./core";

import {
  BuildConflict,
  BuildForbidden,
  BuildInvalid,
} from "@/lib/operationErrors";
import { requireProjectAccess } from "@/projects/authority";
import { createOwnedStore } from "@/projects/ownedRecords";
import { adminDb } from "@/services/firebaseAdmin";
import { calendarDay } from "@/time/buffaloDate";

const store = createOwnedStore("rollingBuildCycles", cycleRecordSchema);
const activeCycleSchema = z.object({ activeCycleId: z.string().nullable() });

export async function listBuildCycles(actorId: string) {
  const now = new Date();
  return (await store.listOwner(actorId)).map((cycle) => ({
    ...cycle,
    progress: cycleProgress(cycle, now),
  }));
}

export async function executeBuildCycle(
  actorId: string,
  command: CycleCommand,
) {
  const now = new Date();
  const today = calendarDay(now);
  const cycle = await store.mutate(
    command.id,
    actorId,
    command.expectedRevision,
    async (current, transaction) => {
      const markerRef = adminDb
        .collection("builders")
        .doc(actorId)
        .collection("buildCycleState")
        .doc("current");
      const markerDocument = await transaction.get(markerRef);
      const marker = markerDocument.exists
        ? activeCycleSchema.parse(markerDocument.data())
        : { activeCycleId: null };
      const meta = {
        id: command.id,
        ownerId: actorId,
        revision: command.expectedRevision + 1,
        createdAt: current?.createdAt ?? now.toISOString(),
        updatedAt: now.toISOString(),
      };
      if (command.action === "start") {
        if (current || marker.activeCycleId) {
          throw new BuildConflict(
            "Finish or withdraw your current cycle before starting another",
          );
        }
        await requireProjectAccess(
          transaction,
          command.project,
          actorId,
          command.mode === "own-project" ? "owner" : "read",
        );
        const result = cycleRecordSchema.parse({
          ...meta,
          project: command.project,
          mode: command.mode,
          startedOn: today,
          durationWeeks: 12,
          status: "running",
          pauses: [],
          endedOn: null,
        });
        transaction.set(markerRef, { activeCycleId: command.id });
        return result;
      }
      if (!current || marker.activeCycleId !== current.id) {
        throw new BuildForbidden();
      }
      // Leaving remains possible after a collaborator grant has been withdrawn.
      if (command.action === "pause" || command.action === "resume") {
        await requireProjectAccess(
          transaction,
          current.project,
          actorId,
          "read",
        );
      }
      try {
        const next = cycleRecordSchema.parse({
          ...transitionCycle(current, command.action, today),
          ...meta,
        });
        if (next.status === "completed" || next.status === "withdrawn") {
          transaction.set(markerRef, { activeCycleId: null });
        }
        return next;
      } catch (error) {
        if (error instanceof RangeError || error instanceof z.ZodError) {
          throw new BuildInvalid(
            error instanceof RangeError
              ? error.message
              : "Invalid lifecycle change",
          );
        }
        throw error;
      }
    },
  );
  return { ...cycle, progress: cycleProgress(cycle, now) };
}

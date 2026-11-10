import { readFile, writeFile, rename } from "node:fs/promises";
import { join } from "node:path";

import { z } from "zod";

import {
  interpretEventRequest,
  judgeEventSearch,
  type EventSearchCriteria,
  type PublicEventCandidate,
} from "../../queries/eventSearchJudgment";
import { jevRunner, type JevRunner } from "../../services/jev";

const Configuration = z
  .object({
    enabled: z.boolean(),
    allowCriteriaProcessing: z.boolean(),
    /** Jacob's Nov 9 approval: addressed private-channel mentions only, never history. */
    allowRequestText: z.boolean().optional(),
    dailyCalls: z.number().int().min(0).max(100),
    allowedSourceIds: z.array(z.string().min(1)).max(100),
    keyFile: z.string(),
  })
  .strict();
const Usage = z
  .object({ date: z.string(), calls: z.number().int().min(0) })
  .strict();
export type JudgmentConfiguration = z.infer<typeof Configuration>;

/** A persisted call cap. No automatic SDK retry can spend beyond this reservation. */
export function boundedRunner(
  run: JevRunner,
  directory: string,
  limit: number,
): JevRunner {
  let queue = Promise.resolve();
  return async (request, options) => {
    const reservation = queue.then(async () => {
      const date = new Date().toISOString().slice(0, 10),
        path = join(directory, "jev-usage.json");
      let usage = { date, calls: 0 };
      try {
        const value = Usage.parse(JSON.parse(await readFile(path, "utf8")));
        if (value.date === date) {
          usage = value;
        }
      } catch (error) {
        if (
          !(
            error instanceof Error &&
            "code" in error &&
            error.code === "ENOENT"
          )
        ) {
          throw error;
        }
      }
      if (usage.calls >= limit) {
        throw new Error("Jev daily call cap reached");
      }
      await writeFile(
        path + ".tmp",
        JSON.stringify({ date, calls: usage.calls + 1 }),
        { mode: 0o600 },
      );
      await rename(path + ".tmp", path);
    });
    queue = reservation.catch(() => {
      /* Keep later reservations serial after rejection. */
    });
    await reservation;
    return run(request, options);
  };
}

export async function createEventJudgment(
  configurationPath: string,
  directory: string,
  injectedRun?: JevRunner,
) {
  const configuration = Configuration.parse(
    JSON.parse(await readFile(configurationPath, "utf8")),
  );
  if (
    !configuration.enabled ||
    !configuration.allowCriteriaProcessing ||
    !configuration.dailyCalls ||
    !configuration.allowedSourceIds.length
  ) {
    return undefined;
  }
  // Key presence alone never authorizes provider use.
  if (!injectedRun && configuration.keyFile) {
    process.env["TYPESAFE_API_KEY"] = (
      await readFile(configuration.keyFile, "utf8")
    ).trim();
  }
  const run =
    injectedRun ?? jevRunner({ timeout: 4000, retry: { maxRetries: 0 } });
  if (!run) {
    return undefined;
  }
  const bounded = boundedRunner(run, directory, configuration.dailyCalls);
  const allowed = new Set(configuration.allowedSourceIds);
  const requestText = configuration.allowRequestText === true;
  return {
    /** Present only when addressed message text may reach the provider. */
    interpret: requestText
      ? (state: { request: string; previous: EventSearchCriteria | null }) =>
          interpretEventRequest(state, bounded)
      : undefined,
    judge: async (
      criteria: EventSearchCriteria,
      candidates: readonly PublicEventCandidate[],
      message?: string,
    ) => {
      if (criteria.reference && !allowed.has(criteria.reference.sourceId)) {
        return null;
      }
      const permitted = candidates.filter(
        (candidate) => candidate.sourceId && allowed.has(candidate.sourceId),
      );
      if (!permitted.length) {
        return null;
      }
      return judgeEventSearch(
        criteria,
        permitted.slice(0, 40),
        bounded,
        requestText ? message : undefined,
      );
    },
  };
}

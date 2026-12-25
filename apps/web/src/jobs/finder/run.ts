import { detectEmployer, type FinderDeps } from "./detect";
import type { EmployerCheck, EmployerTarget } from "./types";

/**
 * Many employers at once (the web reader keeps one request at a time per
 * host), resuming from earlier results.
 */

/** Statuses a new proposal can change. */
const OPEN_TO_HINTS = new Set([
  "no-website-found",
  "no-careers-page",
  "no-openings-listed",
  "blocked",
]);

/** Whether an employer needs a (new) check. */
export function needsCheck(
  target: EmployerTarget,
  previous: EmployerCheck | undefined,
  force: boolean,
): boolean {
  if (force || !previous) {
    return true;
  }
  if (!OPEN_TO_HINTS.has(previous.status)) {
    return false;
  }
  const site = target.website ? new URL(target.website).hostname : null;
  const known = previous.website
    ? new URL(previous.website.url).hostname
    : null;
  const tried = previous.notes.join(" ");
  return (
    (site !== null &&
      site !== known &&
      !tried.includes(site.replace(/^www\./u, ""))) ||
    (target.careersUrl !== undefined &&
      previous.careersUrl === null &&
      !tried.includes(target.careersUrl))
  );
}

/** Two filings for one board are one source: the first keeps the candidate. */
export function settleDuplicates(
  checks: readonly EmployerCheck[],
): EmployerCheck[] {
  const taken = new Map<string, string>();
  return checks.map((check) => {
    if (!check.candidate) {
      return check;
    }
    const { adapter: _adapter, ...fields } = check.candidate.collector;
    const key = JSON.stringify([_adapter, fields]);
    const first = taken.get(key) ?? taken.get(check.candidate.source.sourceId);
    if (!first) {
      taken.set(key, check.candidate.source.sourceId);
      taken.set(
        check.candidate.source.sourceId,
        check.candidate.source.sourceId,
      );
      return check;
    }
    return {
      ...check,
      status: "already-registered",
      registeredAs: first,
      candidate: null,
      notes: [
        ...check.notes,
        "another filing's candidate reads the same board",
      ],
    };
  });
}

export async function runFinder(
  targets: readonly EmployerTarget[],
  deps: FinderDeps,
  options: {
    concurrency: number;
    onChecked: (check: EmployerCheck, done: number) => void;
  },
): Promise<void> {
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < targets.length) {
      const target = targets[next++]!;
      try {
        const check = await detectEmployer(target, deps);
        done += 1;
        options.onChecked(check, done);
      } catch (error) {
        // Left unchecked, so the next run tries it again.
        console.error(
          `${target.name}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
  };
  await Promise.all(Array.from({ length: options.concurrency }, worker));
}

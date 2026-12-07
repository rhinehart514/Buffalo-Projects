import {
  checkDataSchema,
  PROBE_CHECK_NAME,
  probeTestSchema,
  recordEventSchema,
  recordLoopSchema,
  recordSourceSchema,
  watchSchema,
  type Actor,
  type ProbeTest,
  type RecordEvent,
  type RecordProject,
  type RecordSource,
  type Watch,
  type WatchInput,
  type WatchesView,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import {
  authorize,
  projectRecordEnabledFor,
  RecordRuleBroken,
  sha256,
  type ActorGrant,
} from "./core";
import { WATCH_JOB } from "./proof";
import { assigneeOf, lastFixerOf } from "./recipeStore";
import {
  defaultProbePorts,
  judge,
  readSite,
  type ProbePorts,
} from "./siteProbe";
import {
  child,
  createRun,
  loadProject,
  projectRef,
  RECORD_COLLECTIONS,
  recordEvents,
  systemGrant,
} from "./store";

/**
 * Watches: a check the record reruns every night. A probe is the record
 * reading the project's own site itself; a skill watch is the agent that
 * recorded the check, sent the same skill every night. When a watched check
 * fails after passing, work opens once, handed to whoever fixed it last.
 */

/**
 * Due again a little under a day later: a once-nightly cron that runs a few
 * minutes early or late still finds it due, so no night is skipped.
 */
const NEXT_RUN_MS = 20 * 3_600_000;
/** Watches read at once: a few slow sites can't hold up everyone else's. */
const CONCURRENCY = 5;
/**
 * How long a run keeps taking new watches. The nightly route may run 240s; a
 * watch already started can take ~35s (four 8s hops and its writes), so new
 * ones stop well before the cap. Whatever is left stays due for the next run.
 */
const RUN_BUDGET_MS = 200_000;

export function nextRunAt(now: Date): string {
  return new Date(now.getTime() + NEXT_RUN_MS).toISOString();
}

/**
 * Run `work` over `items`, at most `concurrency` at once, starting nothing
 * once `stillTime()` says no. Each result is in its item's place; an item
 * never started is "unstarted".
 */
export async function runBounded<T, R>(
  items: readonly T[],
  work: (item: T) => Promise<R>,
  options: { concurrency: number; stillTime: () => boolean },
): Promise<(R | "unstarted")[]> {
  const results: (R | "unstarted")[] = items.map(() => "unstarted");
  let next = 0;
  const lane = async () => {
    while (next < items.length && options.stillTime()) {
      const index = next;
      next += 1;
      results[index] = await work(items[index]!);
    }
  };
  await Promise.all(
    Array.from(
      { length: Math.max(1, Math.min(options.concurrency, items.length)) },
      lane,
    ),
  );
  return results;
}
const PROBES: readonly ProbeTest[] = probeTestSchema.options;
const PROBE_NAMES = new Set(Object.values(PROBE_CHECK_NAME));

function watchesRef(db: Firestore) {
  return db.collection(RECORD_COLLECTIONS.watches);
}

function watchId(projectId: string, name: string): string {
  return `${projectId}_${sha256(name.toLowerCase()).slice(0, 16)}`;
}

/** The project's first linked site: the only address a probe may read. */
async function siteSourceOf(
  db: Firestore,
  projectId: string,
): Promise<RecordSource | null> {
  const snap = await projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.sources)
    .limit(100)
    .get();
  const site = snap.docs
    .map((doc) => recordSourceSchema.parse(doc.data()))
    .filter((source) => source.kind === "site" && source.url)
    .sort((a, b) => a.attachedAt.localeCompare(b.attachedAt))[0];
  return site ?? null;
}

async function siteOf(
  db: Firestore,
  projectId: string,
): Promise<string | null> {
  return (await siteSourceOf(db, projectId))?.url ?? null;
}

async function recentChecks(
  db: Firestore,
  projectId: string,
): Promise<RecordEvent[]> {
  const snap = await projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.events)
    .orderBy("recordedAt", "desc")
    .limit(200)
    .get();
  return snap.docs
    .map((doc) => recordEventSchema.parse(doc.data()))
    .filter((event) => event.kind === "check");
}

/** The newest real check under each name, and who recorded it. */
function latestByName(
  checks: readonly RecordEvent[],
): Map<string, { result: "pass" | "warn" | "fail"; actor: Actor; at: string }> {
  const latest = new Map<
    string,
    { result: "pass" | "warn" | "fail"; actor: Actor; at: string }
  >();
  for (const event of checks) {
    const data = checkDataSchema.safeParse(event.data).data;
    if (!data || data.simulated || latest.has(data.name)) {
      continue;
    }
    latest.set(data.name, {
      result: data.result,
      actor: event.actor,
      at: event.at,
    });
  }
  return latest;
}

function view(watch: Watch) {
  const { memberIds: _memberIds, ...shown } = watch;
  return shown;
}

/**
 * A grant for the record's own nightly job, acting for a person still on the
 * project, and only while the project record is open to them.
 */
export function jobGrant(
  watch: Pick<Watch, "ownerId">,
  project: Pick<RecordProject, "members" | "memberIds">,
  env: Readonly<Record<string, string | undefined>> = process.env,
): ActorGrant | null {
  const owner = project.members[watch.ownerId]
    ? watch.ownerId
    : project.memberIds.find((uid) => project.members[uid] === "owner");
  return owner && projectRecordEnabledFor(owner, env)
    ? systemGrant(WATCH_JOB, owner)
    : null;
}

/** Who gets the work when a watched check comes back failing. */
async function fixerOf(db: Firestore, watch: Watch, project: RecordProject) {
  const fixer =
    (await lastFixerOf(db, project.id, watch.name)) ??
    (watch.runner
      ? { kind: "agent" as const, keyId: "watch", ...watch.runner }
      : watch.createdBy);
  const assignee = assigneeOf(fixer);
  return assignee && project.members[assignee.holderId] ? assignee : null;
}

/**
 * Settle one result against the last: a pass clears an old regression; a
 * failure after a pass opens one high-severity task, once, until it closes.
 */
async function settle(
  db: Firestore,
  watch: Watch,
  project: RecordProject,
  result: "pass" | "warn" | "fail" | null,
  now: Date,
): Promise<Partial<Watch>> {
  if (result === null) {
    return {};
  }
  const at = now.toISOString();
  if (result === "pass") {
    return { lastResult: result, lastPassAt: at, regressionLoopId: null };
  }
  let open = false;
  if (watch.regressionLoopId) {
    const snap = await child(
      db,
      project.id,
      RECORD_COLLECTIONS.loops,
      watch.regressionLoopId,
    ).get();
    open =
      snap.exists && recordLoopSchema.parse(snap.data()).state !== "closed";
  }
  const cameBack =
    result === "fail" &&
    watch.lastPassAt !== null &&
    watch.lastResult !== "fail";
  const grant = jobGrant(watch, project);
  if (!cameBack || open || !grant) {
    return { lastResult: result };
  }
  const assignee = await fixerOf(db, watch, project);
  const [opened] = await recordEvents(
    db,
    grant,
    project.id,
    [
      {
        clientId: `came-back-${watch.id}-${at.slice(0, 10)}`,
        kind: "task",
        title: `Came back: ${watch.name}`.slice(0, 280),
        body: `${watch.name} passed${watch.lastPassAt ? ` on ${watch.lastPassAt.slice(0, 10)}` : ""} and fails again tonight. Watched nightly.`,
        data: assignee ? { severity: "high", assignee } : { severity: "high" },
      },
    ],
    now,
  );
  return { lastResult: result, regressionLoopId: opened?.loopId ?? null };
}

/** Run one watch now: a probe reads the site; a skill watch reads the agent's last result. */
async function runWatch(
  db: Firestore,
  watch: Watch,
  now: Date,
  ports: ProbePorts,
): Promise<"ran" | "skipped"> {
  const project = await loadProject(db, watch.projectId).catch(() => null);
  if (!project || project.status !== "active") {
    return "skipped";
  }
  // Closed to its people: the record does nothing for them, nightly included.
  const grant = jobGrant(watch, project);
  if (!grant) {
    return "skipped";
  }
  let result: "pass" | "warn" | "fail" | null = null;
  if (watch.kind === "probe" && watch.probe) {
    const site = await siteSourceOf(db, project.id);
    if (!site?.url) {
      return "skipped";
    }
    const judged = judge(watch.probe, await readSite(site.url, ports));
    await recordEvents(
      db,
      grant,
      project.id,
      [
        {
          clientId: `watch-${watch.id}-${now.toISOString().slice(0, 13)}`,
          kind: "check",
          title: `${watch.name}: ${judged.detail}`.slice(0, 280),
          // The record read this site itself: the proof shows it as its check.
          sourceId: site.id,
          data: { name: watch.name, result: judged.result, simulated: false },
        },
      ],
      now,
    );
    result = judged.result;
  } else {
    result =
      latestByName(await recentChecks(db, project.id)).get(watch.name)
        ?.result ?? null;
  }
  const change = await settle(db, watch, project, result, now);
  await watchesRef(db)
    .doc(watch.id)
    .update({ ...change, lastRunAt: now.toISOString() });
  return "ran";
}

/** Take a due watch for this run: one taker, however many look at once. */
async function claim(
  db: Firestore,
  id: string,
  now: Date,
): Promise<Watch | null> {
  return db.runTransaction(async (tx) => {
    const ref = watchesRef(db).doc(id);
    const snap = await tx.get(ref);
    if (!snap.exists) {
      return null;
    }
    const watch = watchSchema.parse(snap.data());
    if (Date.parse(watch.nextAt) > now.getTime()) {
      return null;
    }
    const nextAt = nextRunAt(now);
    tx.update(ref, { nextAt });
    return { ...watch, nextAt };
  });
}

/**
 * Run every watch that's due: all of them for the nightly job, or one
 * project's when someone opens it and the night was missed.
 */
export async function runDueWatches(
  db: Firestore,
  now: Date,
  options: {
    projectId?: string;
    limit?: number;
    ports?: ProbePorts;
    /** How long to keep taking new watches, in ms of the ports' clock. */
    budgetMs?: number;
  } = {},
): Promise<{ ran: number; skipped: number }> {
  const limit = options.limit ?? 50;
  const ports = options.ports ?? defaultProbePorts;
  const started = ports.clock();
  const budget = options.budgetMs ?? RUN_BUDGET_MS;
  const due = options.projectId
    ? (
        await watchesRef(db)
          .where("projectId", "==", options.projectId)
          .limit(50)
          .get()
      ).docs
        .map((doc) => watchSchema.parse(doc.data()))
        .filter((watch) => Date.parse(watch.nextAt) <= now.getTime())
    : (
        await watchesRef(db)
          .where("nextAt", "<=", now.toISOString())
          .orderBy("nextAt")
          .limit(limit)
          .get()
      ).docs.map((doc) => watchSchema.parse(doc.data()));
  const outcomes = await runBounded(
    due.slice(0, limit),
    async (candidate) => {
      const watch = await claim(db, candidate.id, now);
      if (!watch) {
        return "taken" as const;
      }
      return runWatch(db, watch, now, ports).catch((error) => {
        console.error("[project-record] watch failed", error);
        return "skipped" as const;
      });
    },
    {
      concurrency: CONCURRENCY,
      stillTime: () => ports.clock() - started < budget,
    },
  );
  return {
    ran: outcomes.filter((outcome) => outcome === "ran").length,
    skipped: outcomes.filter((outcome) => outcome === "skipped").length,
  };
}

/** A project's watches, what else could be watched, and whether there's a site. */
export async function readWatches(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  now: Date,
  ports: ProbePorts = defaultProbePorts,
): Promise<WatchesView> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  await runDueWatches(db, now, {
    projectId,
    limit: 10,
    ports,
    budgetMs: 10_000,
  }).catch(() => undefined);
  const [snap, checks, site] = await Promise.all([
    watchesRef(db).where("projectId", "==", projectId).limit(50).get(),
    recentChecks(db, projectId),
    siteOf(db, projectId),
  ]);
  const watches = snap.docs
    .map((doc) => watchSchema.parse(doc.data()))
    .sort((a, b) => a.name.localeCompare(b.name));
  const watched = new Set(watches.map((watch) => watch.name));
  const watchable = [...latestByName(checks).entries()].flatMap(
    ([name, latest]) =>
      watched.has(name) ||
      PROBE_NAMES.has(name) ||
      latest.actor.kind !== "agent"
        ? []
        : [
            {
              name,
              kind: "skill" as const,
              runner: {
                holderId: latest.actor.holderId,
                label: latest.actor.label,
              },
            },
          ],
  );
  return { watches: watches.map(view), watchable, site };
}

/**
 * Watch something nightly: the project's own site (four probes), or a check
 * an agent recorded (that agent reruns its skill every night). Watching what
 * is already watched changes nothing.
 */
export async function watch(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  input: WatchInput,
  now: Date,
  ports: ProbePorts = defaultProbePorts,
): Promise<WatchesView> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "record");
  if (project.status !== "active") {
    throw new RecordRuleBroken("conflict", "It's paused: nothing is watched");
  }
  const base = {
    projectId,
    memberIds: project.memberIds,
    createdBy: grant.actor,
    ownerId: grant.principalId,
    createdAt: now.toISOString(),
    // Due now: the first result shows at once, then nightly.
    nextAt: now.toISOString(),
    lastResult: null,
    lastRunAt: null,
    lastPassAt: null,
    regressionLoopId: null,
  };
  if ("site" in input) {
    if (!(await siteOf(db, projectId))) {
      throw new RecordRuleBroken("invalid", "Link the project's site first");
    }
    for (const probe of PROBES) {
      const name = PROBE_CHECK_NAME[probe];
      const ref = watchesRef(db).doc(watchId(projectId, name));
      await ref
        .create(
          watchSchema.parse({
            ...base,
            id: ref.id,
            name,
            kind: "probe",
            probe,
            runner: null,
            scheduleId: null,
          }),
        )
        .catch(() => undefined);
    }
    return readWatches(db, grant, projectId, now, ports);
  }
  const latest = latestByName(await recentChecks(db, projectId)).get(
    input.check,
  );
  if (!latest) {
    throw new RecordRuleBroken(
      "not-found",
      "No check by that name on this project",
    );
  }
  if (latest.actor.kind !== "agent") {
    throw new RecordRuleBroken(
      "invalid",
      "Only a check an agent recorded can be rerun nightly",
    );
  }
  const ref = watchesRef(db).doc(watchId(projectId, input.check));
  if ((await ref.get()).exists) {
    return readWatches(db, grant, projectId, now, ports);
  }
  const runner = { holderId: latest.actor.holderId, label: latest.actor.label };
  const run = await createRun(
    db,
    grant,
    {
      skill: input.check,
      runner,
      target: { projectIds: [projectId] },
      every: "day",
      clientId: `watch-${ref.id}`,
    },
    now,
  );
  await ref
    .create(
      watchSchema.parse({
        ...base,
        id: ref.id,
        name: input.check,
        kind: "skill",
        probe: null,
        runner,
        scheduleId: run.id,
        // The run just went out: read its result tomorrow night.
        nextAt: nextRunAt(now),
        lastResult: latest.result,
        lastPassAt: latest.result === "pass" ? latest.at : null,
      }),
    )
    .catch(() => undefined);
  return readWatches(db, grant, projectId, now, ports);
}

/** Stop watching: the nightly run stops too. */
export async function unwatch(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  name: string,
  now: Date,
): Promise<WatchesView> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "record");
  const ref = watchesRef(db).doc(watchId(projectId, name));
  const snap = await ref.get();
  if (snap.exists) {
    const watched = watchSchema.parse(snap.data());
    if (watched.scheduleId) {
      await db
        .collection(RECORD_COLLECTIONS.runs)
        .doc(watched.scheduleId)
        .update({ every: null, nextAt: null })
        .catch(() => undefined);
    }
    await ref.delete();
  }
  return readWatches(db, grant, projectId, now);
}

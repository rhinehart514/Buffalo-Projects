// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// QUEUE SERVICE
// Firestore-backed job queue. Write once, drain from cron.
// Topics: evidence.normalize, agent.coach.draft, evidence.health-check, metric.rollup
// Storage: jobs/{jobId}
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue, type Timestamp } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

export type QueueTopic =
  | "evidence.normalize"
  | "agent.coach.draft"
  | "evidence.health-check"
  | "metric.rollup";

export type JobStatus = "pending" | "running" | "completed" | "failed";

export interface QueueJob<P = unknown> {
  id: string;
  topic: QueueTopic;
  payload: P;
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  /** Earliest time this job may be claimed. */
  availableAt: Date;
  lastError?: string;
  createdAt: Date;
  updatedAt: Date;
  /** If this job was produced as a DLQ entry, the original error summary. */
  dlq?: boolean;
}

const DEFAULT_MAX_ATTEMPTS = 3;

function jobsRef() {
  return adminDb.collection("jobs");
}

/**
 * Enqueue a job. Returns the job id.
 * Idempotency: pass `opts.id` to make this a no-op on re-enqueue (uses create()).
 */
export async function enqueue<P>(
  topic: QueueTopic,
  payload: P,
  opts?: {
    id?: string;
    delaySeconds?: number;
    maxAttempts?: number;
  },
): Promise<string> {
  const now = new Date();
  const availableAt = opts?.delaySeconds
    ? new Date(now.getTime() + opts.delaySeconds * 1000)
    : now;
  const data = {
    topic,
    payload,
    status: "pending" as JobStatus,
    attempts: 0,
    maxAttempts: opts?.maxAttempts ?? DEFAULT_MAX_ATTEMPTS,
    availableAt,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };

  if (opts?.id) {
    try {
      await jobsRef().doc(opts.id).create(data);
      return opts.id;
    } catch (err) {
      const code = (err as { code?: number | string }).code;
      // ALREADY_EXISTS — duplicate enqueue is a noop.
      if (code === 6 || code === "already-exists") {
        return opts.id;
      }
      throw err;
    }
  }

  const ref = await jobsRef().add(data);
  return ref.id;
}

/** Enqueue directly into a failed state with error context (DLQ). */
export async function enqueueDLQ<P>(
  topic: QueueTopic,
  payload: P,
  error: Error,
): Promise<string> {
  const ref = await jobsRef().add({
    topic,
    payload,
    status: "failed" satisfies JobStatus,
    attempts: 0,
    maxAttempts: 0,
    availableAt: new Date(),
    lastError: error.message,
    dlq: true,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  return ref.id;
}

export interface DrainResult {
  claimed: number;
  completed: number;
  failed: number;
  retried: number;
}

export type JobHandler<P = unknown> = (job: QueueJob<P>) => Promise<void>;

/**
 * Drain up to `maxJobs` pending jobs for `topic` and pass each to `handler`.
 * Each job is atomically claimed (pending → running) via Firestore transaction
 * so two concurrent drains never double-process.
 *
 * On handler success: status → completed.
 * On handler error: attempts++; if attempts < maxAttempts, status → pending with
 *   exponential backoff (2^attempts minutes); else status → failed.
 */
export async function drainOnce(
  topic: QueueTopic,
  handler: JobHandler,
  opts?: { maxJobs?: number; deadlineMs?: number },
): Promise<DrainResult> {
  const maxJobs = opts?.maxJobs ?? 10;
  const deadline = opts?.deadlineMs
    ? Date.now() + opts.deadlineMs
    : Number.POSITIVE_INFINITY;

  const result: DrainResult = {
    claimed: 0,
    completed: 0,
    failed: 0,
    retried: 0,
  };

  for (let i = 0; i < maxJobs; i++) {
    if (Date.now() > deadline) {
      break;
    }
    const job = await claimNext(topic);
    if (!job) {
      break;
    }
    result.claimed++;
    try {
      await handler(job);
      await jobsRef().doc(job.id).update({
        status: "completed",
        updatedAt: FieldValue.serverTimestamp(),
      });
      result.completed++;
    } catch (err) {
      const attempts = job.attempts + 1;
      const msg = err instanceof Error ? err.message : String(err);
      if (attempts >= job.maxAttempts) {
        await jobsRef().doc(job.id).update({
          status: "failed",
          attempts,
          lastError: msg,
          updatedAt: FieldValue.serverTimestamp(),
        });
        result.failed++;
        logger.error("queue job failed", {
          jobId: job.id,
          topic: job.topic,
          attempts,
          error: msg,
        });
      } else {
        const backoffMs = Math.pow(2, attempts) * 60_000;
        const availableAt = new Date(Date.now() + backoffMs);
        await jobsRef().doc(job.id).update({
          status: "pending",
          attempts,
          availableAt,
          lastError: msg,
          updatedAt: FieldValue.serverTimestamp(),
        });
        result.retried++;
      }
    }
  }
  return result;
}

async function claimNext(topic: QueueTopic): Promise<QueueJob | null> {
  const now = new Date();
  const snap = await jobsRef()
    .where("topic", "==", topic)
    .where("status", "==", "pending")
    .where("availableAt", "<=", now)
    .orderBy("availableAt", "asc")
    .limit(5)
    .get();

  for (const doc of snap.docs) {
    const claimed = await adminDb.runTransaction(async (tx) => {
      const fresh = await tx.get(doc.ref);
      const data = fresh.data();
      if (!data || data["status"] !== "pending") {
        return null;
      }
      tx.update(doc.ref, {
        status: "running",
        updatedAt: FieldValue.serverTimestamp(),
      });
      return { id: doc.id, ...data };
    });
    if (claimed) {
      return hydrateJob(claimed);
    }
  }
  return null;
}

function hydrateJob(raw: Record<string, unknown> & { id: string }): QueueJob {
  const toDate = (v: unknown): Date => {
    if (v instanceof Date) {
      return v;
    }
    if (v && typeof (v as Timestamp).toDate === "function") {
      return (v as Timestamp).toDate();
    }
    return new Date();
  };
  return {
    id: raw.id,
    topic: raw["topic"] as QueueTopic,
    payload: raw["payload"],
    status: raw["status"] as JobStatus,
    attempts: (raw["attempts"] as number) ?? 0,
    maxAttempts: (raw["maxAttempts"] as number) ?? DEFAULT_MAX_ATTEMPTS,
    availableAt: toDate(raw["availableAt"]),
    lastError: raw["lastError"] as string | undefined,
    createdAt: toDate(raw["createdAt"]),
    updatedAt: toDate(raw["updatedAt"]),
    dlq: raw["dlq"] as boolean | undefined,
  };
}

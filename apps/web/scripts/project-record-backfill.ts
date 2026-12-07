// Read-only dry run: maps production's builder-side records onto the project
// record and proves every row lands in exactly one bucket. It writes nothing.
// Applying the plan is a separate step that needs Jacob's explicit approval.
//
//   pnpm --filter @buffalo/web exec tsx scripts/project-record-backfill.ts --project <gcp-project> [--json]
//
// Uses your gcloud application-default credentials.

import { initializeApp } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { z } from "zod";

import {
  ledgerBalances,
  planBackfill,
  type LegacyInput,
} from "../src/projectRecord/backfill";

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

// Legacy documents are read through schemas that tolerate their history:
// anything missing or malformed becomes null instead of a guess.
const text = z.string().min(1).nullable().catch(null).default(null);
const ids = z.array(z.string()).catch([]).default([]);
const when = z
  .union([
    z.instanceof(Timestamp).transform((t) => t.toDate().toISOString()),
    z.string(),
  ])
  .nullable()
  .catch(null)
  .default(null);
const projectDoc = z.object({
  title: z.string().min(1).catch("(untitled)").default("(untitled)"),
  githubRepoUrl: text,
  projectUrl: text,
  coOwnerIds: ids,
  collaboratorIds: ids,
  privacy: text,
  createdAt: when,
});
const repoDoc = z.object({ fullName: z.string(), liveUrl: text });
const gridDoc = z.object({
  projects: z.array(z.unknown()).catch([]).default([]),
  linked: z.array(z.unknown()).catch([]).default([]),
  workProjectIds: z.record(z.string(), z.string()).catch({}).default({}),
});
const entryDoc = z.object({
  projectId: text,
  source: z.string().catch("manual").default("manual"),
  title: z.string().catch("").default(""),
  visibility: text,
  githubData: z.object({ repoName: text }).nullable().catch(null).default(null),
  occurredAt: when,
});
const checkDoc = z.object({
  repo: z.string().catch("").default(""),
  analysis: z.string().catch("").default(""),
  verdict: z.string().catch("").default(""),
  tone: z.string().catch("").default(""),
  simulated: z.boolean().catch(false).default(false),
  runAt: text,
});
const handoffDoc = z.object({
  repo: z.string().catch("").default(""),
  kind: z.string().catch("").default(""),
  status: z.string().catch("").default(""),
  title: text,
});

async function main() {
  const projectId = arg("--project");
  if (!projectId) {
    throw new Error("Pass --project <gcp project id>");
  }
  const db = getFirestore(initializeApp({ projectId }, "record-backfill"));
  const ownerOf = (path: string) => path.split("/")[1] ?? "";

  const [projects, grids, entries, checks, handoffs] = await Promise.all([
    db.collectionGroup("projects").get(),
    db.collectionGroup("projectImport").get(),
    db
      .collectionGroup("workEntries")
      .select(
        "projectId",
        "source",
        "title",
        "visibility",
        "githubData",
        "occurredAt",
      )
      .get(),
    db.collectionGroup("projectChecks").get(),
    db.collectionGroup("handoffs").get(),
  ]);
  const input: LegacyInput = {
    projects: projects.docs
      .filter((d) => d.ref.path.startsWith("builders/"))
      .map((d) => ({
        id: d.id,
        storageOwnerId: ownerOf(d.ref.path),
        ...projectDoc.parse(d.data()),
      })),
    grids: grids.docs
      .filter((d) => d.id === "state")
      .map((d) => {
        const grid = gridDoc.parse(d.data());
        return {
          ownerId: ownerOf(d.ref.path),
          repos: [...grid.projects, ...grid.linked].flatMap((repo) => {
            const parsed = repoDoc.safeParse(repo);
            return parsed.success ? [parsed.data] : [];
          }),
          ties: grid.workProjectIds,
        };
      }),
    workEntries: entries.docs.map((d) => {
      const entry = entryDoc.parse(d.data());
      return {
        id: d.id,
        ownerId: ownerOf(d.ref.path),
        projectId: entry.projectId,
        source: entry.source,
        title: entry.title,
        visibility: entry.visibility,
        repoName: entry.githubData?.repoName ?? null,
        occurredAt: entry.occurredAt,
      };
    }),
    checks: checks.docs.map((d) => ({
      ownerId: ownerOf(d.ref.path),
      ...checkDoc.parse(d.data()),
    })),
    handoffs: handoffs.docs.map((d) => ({
      id: d.id,
      ownerId: ownerOf(d.ref.path),
      ...handoffDoc.parse(d.data()),
    })),
  };
  const plan = planBackfill(input);
  const balanced = ledgerBalances(plan, input);
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify({ balanced, ...plan }, null, 2));
  } else {
    console.log(`Ledger balances: ${balanced ? "yes" : "NO"}`);
    for (const [kind, buckets] of Object.entries(plan.ledger)) {
      console.log(`  ${kind.padEnd(12)} ${JSON.stringify(buckets)}`);
    }
    console.log(
      `Projects planned: ${plan.projects.length}; source conflicts: ${plan.sourceConflicts.length}; entries that were public: ${plan.previouslyPublicEntries}`,
    );
    console.log("Needs a person:");
    for (const reason of plan.reasons.filter(
      (r) => r.bucket === "needs-person",
    )) {
      console.log(`  [${reason.kind}] ${reason.id}: ${reason.reason}`);
    }
  }
  process.exitCode = balanced ? 0 : 1;
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});

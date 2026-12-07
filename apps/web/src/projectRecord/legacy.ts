import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import type { LegacyInput } from "./backfill";

/**
 * Reads today's builder-side records for the backfill and the migration.
 * Read-only: it never writes, and it tolerates each collection's history,
 * so anything missing or malformed becomes null instead of a guess.
 */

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
  description: text,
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
  annotation: text,
  narrative: z
    .object({ shipped: text, learned: text, next: text })
    .nullable()
    .catch(null)
    .default(null),
  evidenceLinks: ids,
  githubData: z
    .object({ repoName: text, repoUrl: text, sha: text })
    .nullable()
    .catch(null)
    .default(null),
  occurredAt: when,
});
const checkDoc = z.object({
  repo: z.string().catch("").default(""),
  analysis: z.string().catch("").default(""),
  verdict: z.string().catch("").default(""),
  tone: z.string().catch("").default(""),
  simulated: z.boolean().catch(false).default(false),
  runAt: text,
  detail: text,
  postedBy: z.object({ kind: z.string() }).nullable().catch(null).default(null),
});
const handoffDoc = z.object({
  repo: z.string().catch("").default(""),
  kind: z.string().catch("").default(""),
  status: z.string().catch("").default(""),
  title: text,
  brief: text,
  createdAt: when,
  result: z
    .object({ summary: text, finishedAt: when })
    .nullable()
    .catch(null)
    .default(null),
});

const ownerOf = (path: string) => path.split("/")[1] ?? "";

function entryBody(entry: z.infer<typeof entryDoc>): string | null {
  const narrative = entry.narrative
    ? [
        entry.narrative.shipped && `Shipped: ${entry.narrative.shipped}`,
        entry.narrative.learned && `Learned: ${entry.narrative.learned}`,
        entry.narrative.next && `Next: ${entry.narrative.next}`,
      ]
    : [];
  const parts = [entry.annotation, ...narrative].filter(
    (part): part is string => Boolean(part),
  );
  return parts.length ? parts.join("\n\n") : null;
}

function entryUrl(entry: z.infer<typeof entryDoc>): string | null {
  const github = entry.githubData;
  if (github?.repoUrl && github.sha) {
    return `${github.repoUrl.replace(/\/$/u, "")}/commit/${github.sha}`;
  }
  return entry.evidenceLinks[0] ?? null;
}

export async function readLegacyInput(db: Firestore): Promise<LegacyInput> {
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
        "annotation",
        "narrative",
        "evidenceLinks",
        "githubData",
        "occurredAt",
      )
      .get(),
    db.collectionGroup("projectChecks").get(),
    db.collectionGroup("handoffs").get(),
  ]);
  return {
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
        body: entryBody(entry),
        url: entryUrl(entry),
      };
    }),
    checks: checks.docs.map((d) => {
      const { postedBy, ...check } = checkDoc.parse(d.data());
      return {
        ownerId: ownerOf(d.ref.path),
        ...check,
        postedBy: postedBy?.kind ?? null,
      };
    }),
    handoffs: handoffs.docs.map((d) => {
      const { result, ...handoff } = handoffDoc.parse(d.data());
      return {
        id: d.id,
        ownerId: ownerOf(d.ref.path),
        ...handoff,
        resultSummary: result?.summary ?? null,
        finishedAt: result?.finishedAt ?? null,
      };
    }),
  };
}

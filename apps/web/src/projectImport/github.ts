// The shape of one imported project: a repository with its live URL, deploy
// health, activity, agent co-authorship, teammates and stage.

import { z } from "zod";

export type DeployMark = "s" | "f" | "p" | "i";

const commitSchema = z.object({
  sha: z.string(),
  message: z.string(),
  at: z.string(),
  author: z.string().nullable(),
});

/** The same record, parsed from outside (a snapshot pushed from someone's machine). */
export const importedProjectSchema = z.object({
  fullName: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  name: z.string().max(120),
  owner: z.string().max(60),
  ownerIsOrg: z.boolean(),
  private: z.boolean(),
  description: z.string().max(500).nullable(),
  topics: z.array(z.string().max(60)).max(30),
  languages: z.array(z.string().max(40)).max(10),
  liveUrl: z.string().url().max(500).nullable(),
  liveUrlSource: z.enum(["homepage", "deployment", "pages"]).nullable(),
  liveStatus: z.number().int().nullable(),
  lastDeploy: z
    .object({ environment: z.string(), state: z.string(), at: z.string() })
    .nullable(),
  deployHistory: z
    .array(z.enum(["s", "f", "p", "i"]))
    .max(12)
    .default([]),
  iconUrl: z.string().max(500).nullable().default(null),
  /** The picture the project's own page offers for itself (its og:image). */
  pictureUrl: z.string().max(800).nullable().default(null),
  lastCommit: commitSchema.nullable().default(null),
  pushedAt: z.string(),
  commits30d: z.number().int().min(0),
  commitsCapped: z.boolean(),
  agentCommits30d: z.number().int().min(0),
  activeDays30d: z.number().int().min(0),
  commitsByDay: z.array(z.number().int().min(0)).max(30).default([]),
  people: z.array(z.string().max(60)).max(100),
  agents: z.array(z.string().max(40)).max(20),
  stage: z.enum(["quiet", "building", "live"]),
  findings: z.array(z.string().max(300)).max(20),
});
export type ImportedProject = Omit<
  z.output<typeof importedProjectSchema>,
  "commitsByDay" | "pictureUrl"
> & { commitsByDay?: number[]; pictureUrl?: string | null };

/** 30 daily counts ending today (UTC), oldest first. */
export function commitsByDay(
  perDay: ReadonlyMap<string, number>,
  now: Date,
): number[] {
  return Array.from({ length: 30 }, (_, index) => {
    const day = new Date(now.getTime() - (29 - index) * 86_400_000)
      .toISOString()
      .slice(0, 10);
    return perDay.get(day) ?? 0;
  });
}

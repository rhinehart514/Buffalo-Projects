import {
  projectPrivacySchema,
  type WorkEntrySource,
  type WorkEntryVisibility,
  workEntrySourceSchema,
  workEntryVisibilitySchema,
} from "@buffalo/schema";
import { z } from "zod";

const nullableString = z.string().nullable();
export const projectWorkProjectionDataSchema = z.object({
  project: z.object({
    id: z.string(),
    ownerId: z.string(),
    title: z.string(),
    description: z.string(),
    slug: nullableString,
    privacy: projectPrivacySchema,
    access: z.enum(["owner", "co_owner", "collaborator"]),
    canEdit: z.boolean(),
    order: z.number(),
    projectUrl: nullableString,
    githubRepoUrl: nullableString,
    coverImageUrl: nullableString,
    currentAsk: nullableString,
    proofStatements: z.array(z.string()),
    metricLabel: nullableString,
    metricValue: nullableString,
    lastActiveAt: z.string(),
  }),
  entries: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      source: workEntrySourceSchema,
      visibility: workEntryVisibilitySchema,
      occurredAt: z.string(),
      evidenceLinks: z.array(z.string()),
      githubMessage: nullableString,
    }),
  ),
  siblings: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      order: z.number(),
    }),
  ),
}) satisfies z.ZodType<ProjectWorkProjectionData>;

export interface ProjectWorkProject {
  readonly id: string;
  readonly ownerId: string;
  readonly title: string;
  readonly description: string;
  readonly slug: string | null;
  readonly privacy: z.infer<typeof projectPrivacySchema>;
  readonly access: "owner" | "co_owner" | "collaborator";
  readonly canEdit: boolean;
  readonly order: number;
  readonly projectUrl: string | null;
  readonly githubRepoUrl: string | null;
  readonly coverImageUrl: string | null;
  readonly currentAsk: string | null;
  readonly proofStatements: readonly string[];
  readonly metricLabel: string | null;
  readonly metricValue: string | null;
  readonly lastActiveAt: string;
}

export interface ProjectWorkEntry {
  readonly id: string;
  readonly title: string;
  readonly source: WorkEntrySource;
  readonly visibility: WorkEntryVisibility;
  readonly occurredAt: string;
  readonly evidenceLinks: readonly string[];
  readonly githubMessage: string | null;
}

export interface ProjectWorkSibling {
  readonly id: string;
  readonly title: string;
  readonly order: number;
}

export interface ProjectWorkProjectionData {
  readonly project: ProjectWorkProject;
  readonly entries: readonly ProjectWorkEntry[];
  readonly siblings: readonly ProjectWorkSibling[];
}

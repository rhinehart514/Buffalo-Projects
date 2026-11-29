// What GET /api/builder/profile answers: everything the Profile screens
// compose, in one body. Client-safe; the server builds it in `read.ts` and
// `profileApi.ts` parses it. Nothing here is stored: each field is what its
// own context already holds for this person.

import { projectPrivacySchema, storedCheckSchema } from "@buffalo/schema";
import { z } from "zod";

import { repositoryTaskSchema } from "@/agentDelegation/repositoryTaskContracts";
import { NO_BACKGROUND, backgroundSchema } from "@/background/contracts";
import { callEventSchema } from "@/calls/eventContract";
import { exchangeSchema } from "@/exchanges/contracts";
import {
  jobMatchSchema,
  skillJobMatchSchema,
} from "@/jobs/projectMatchContract";
import { papersSchema } from "@/papers/contracts";
import { publicEngagementCreditSchema } from "@/projectEngagements/contracts";
import { importedProjectSchema } from "@/projectImport/github";
import { importStateSchema, projectChoiceSchema } from "@/projectImport/model";
import { wantsSchema } from "@/wants/contracts";

const coOwnedSchema = z.object({
  /** Whose Projects collection holds it: the one who started it. */
  ownerId: z.string(),
  ownerName: z.string(),
  projectId: z.string(),
  title: z.string(),
  description: z.string(),
  privacy: projectPrivacySchema,
  liveUrl: z.string().nullable(),
});

export type CoOwnedProject = z.infer<typeof coOwnedSchema>;

const mateSchema = z.object({
  uid: z.string(),
  name: z.string(),
  login: z.string().nullable(),
  projects: z.array(importedProjectSchema),
  choices: z.record(z.string(), projectChoiceSchema),
  checks: z.array(storedCheckSchema),
  handoffs: z.array(repositoryTaskSchema),
});

export const profileReadBodySchema = z.object({
  /** The first team the person is on, with what teammates share. */
  team: z
    .object({
      id: z.string(),
      name: z.string(),
      mates: z.array(mateSchema),
    })
    .nullable(),
  state: importStateSchema.nullable(),
  checks: z.array(storedCheckSchema),
  handoffs: z.array(repositoryTaskSchema),
  exchanges: z.array(exchangeSchema),
  wants: wantsSchema,
  /** What the person has done, in their own lines. Absent from older servers. */
  background: backgroundSchema.default(NO_BACKGROUND),
  papers: papersSchema,
  /** Projects someone else started that the person co-owns. */
  coOwned: z.array(coOwnedSchema).default([]),
  /** Credits both sides kept: on the person's own Projects, and where they are the party. */
  credits: z
    .object({
      onProjects: z.array(publicEngagementCreditSchema),
      asParty: z.array(publicEngagementCreditSchema),
    })
    .default({ onProjects: [], asParty: [] }),
  roles: z.array(jobMatchSchema),
  skillMatches: z.array(skillJobMatchSchema),
  events: z.array(callEventSchema),
  emails: z.boolean(),
});

/** What the server sends: the input side, since the client parses it again. */
export type ProfileReadBody = z.input<typeof profileReadBodySchema>;

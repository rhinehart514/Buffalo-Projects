import { z } from "zod";

import {
  counterpartySchema,
  type Exchange,
  type OpenExchange,
} from "./contracts";

import type { DoorDeclaration } from "@/emailDoor/contracts";

/**
 * "Is this still open?", asked about one employer's role. Client-safe: the
 * button on a role's page, the email door and the pool all go by these.
 */
const roleSchema = z.object({
  jobId: z.string().trim().min(1).max(200),
  title: z.string().trim().min(1).max(200),
  employer: counterpartySchema.shape.name,
  organizationSlug: counterpartySchema.shape.organizationSlug,
});
export type AskedRole = z.input<typeof roleSchema>;

/** The question asked by someone who was not signed in; `composition/jobAskDoor.ts` finishes it. */
export const JOB_ASK_DOOR = {
  kind: "jobAsk",
  phrase: "ask if a role is still open",
  payload: roleSchema,
} as const satisfies DoorDeclaration;

/** The exchange a person opens about a role: the question, or that they applied. */
export function aboutRole(
  kind: "question" | "application",
  { jobId, title, employer, organizationSlug }: AskedRole,
): OpenExchange {
  return {
    kind,
    subject: kind === "question" ? `Is ${title} still open?` : title,
    with: { kind: "organization", name: employer, organizationSlug },
    about: { jobId },
    sent: true,
  };
}

/** The question this person already has about a posting. */
export function questionAbout(
  exchanges: readonly Exchange[],
  jobId: string,
): Exchange | undefined {
  return exchanges.find(
    ({ kind, about }) => kind === "question" && about?.jobId === jobId,
  );
}

/** The listed role a question is put to an Organization about, or null. */
export function roleAskedAbout({
  kind,
  with: { organizationSlug },
  about,
}: Pick<Exchange, "kind" | "with" | "about">) {
  const jobId = about?.jobId;
  return kind === "question" && organizationSlug && jobId
    ? { organizationSlug, jobId }
    : null;
}

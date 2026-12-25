import "server-only";

import { z } from "zod";

import type { PostingAgent, RoleSyncResult } from "./agentPosting";
import type { RoleSync } from "./agentPostingContracts";
import { keptOrganizations } from "./keptOrganizations";
import { OrganizationTeamError } from "./managementErrors";
import { readApply } from "./offeringInput";
import { createOrganizationOfferings } from "./offerings";
import { loadOrganizationPage } from "./pageRead";
import { readPasted } from "./pastedPosting";
import { readTeamOnPage } from "./teamOnPage";

import { postedJobPath } from "@/jobs/jobSlugs";
import { organizationPath } from "@/lib/pagePaths";
import { publicPageUrl } from "@/lib/publicPages";
import type { OrganizationRecordV1 } from "@/organizationRecord/contracts";
import { ANSWER_LABELS, shortDay } from "@/organizationRecord/employerAnswer";
import {
  offeringFieldsSchema,
  type OrganizationOffering,
} from "@/organizationRecord/offeringContracts";
import { standingLine } from "@/organizationRecord/postedJobStanding";
import type { NetworkSubject } from "@/services/http/networkAuth";

/**
 * What a person's own agent reads and drafts about jobs at the Organizations
 * that person keeps. A draft is seen by the Organization's team only: posting
 * it, and saying a role is still open, are the person's to press on the page.
 */

export interface AgentRole {
  /** A job posted or drafted here; pass it back to change or fill it. */
  readonly id?: string;
  readonly title: string;
  /** draft: not posted. listed: read from the employer's own site. */
  readonly state: "draft" | "listed" | "posted" | "down" | "filled" | "closed";
  /** Where it stands, in the words its team sees. */
  readonly standing: string;
  readonly link: string | null;
}

export interface AgentOrganization {
  readonly id: string;
  readonly name: string;
  /** The page where the person answers for roles and posts drafts. */
  readonly page: string;
  readonly roles: readonly AgentRole[];
  /** true: the person let this agent post, change and close these jobs. */
  readonly mayChange?: boolean;
}

export const roleDraftSchema = z
  .object({
    /** Needed only when the person keeps more than one page. */
    organizationId: z.string().trim().min(1).max(200).optional(),
    /** The posting's words or its link; fields below win over what it says. */
    pasted: z.string().trim().min(3).max(20_000).optional(),
    title: z.string().trim().min(1).max(160).optional(),
    description: z.string().trim().min(1).max(6000).optional(),
    pay: z.string().trim().min(1).max(120).optional(),
    location: z.string().trim().min(1).max(160).optional(),
    /** A link, an email or a phone number. */
    apply: z.string().trim().min(3).max(2000).optional(),
  })
  .strict();
export type RoleDraft = z.infer<typeof roleDraftSchema>;

export type RoleDraftResult =
  | {
      readonly drafted: true;
      readonly role: Pick<
        OrganizationOffering,
        "title" | "description" | "pay" | "location"
      > & { readonly apply: string };
      readonly post: string;
      readonly next: string;
    }
  | {
      readonly drafted: false;
      readonly missing: readonly string[];
      readonly next: string;
    };

export interface AgentRolesDependencies {
  readonly kept: (uid: string) => Promise<readonly OrganizationRecordV1[]>;
  readonly team: typeof readTeamOnPage;
  readonly page: typeof loadOrganizationPage;
  readonly read: typeof readPasted;
  readonly save: ReturnType<typeof createOrganizationOfferings>["mutate"];
}

const defaults = (): AgentRolesDependencies => ({
  kept: (uid) => keptOrganizations(undefined, uid),
  team: readTeamOnPage,
  page: loadOrganizationPage,
  read: readPasted,
  save: createOrganizationOfferings().mutate,
});

const pageOf = ({ slug }: Pick<OrganizationRecordV1, "slug">) =>
  publicPageUrl(organizationPath(slug));

/** Every role at the Organizations this person keeps, and where each stands. */
export async function readAgentRoles(
  person: NetworkSubject,
  dependencies: AgentRolesDependencies = defaults(),
  /** Whether this agent may change an Organization's jobs; absent: closed. */
  mayChange?: (organizationId: string) => Promise<boolean>,
): Promise<AgentOrganization[]> {
  const kept = await dependencies.kept(person.uid);
  const read = await Promise.all(
    kept.map(async (organization): Promise<AgentOrganization | null> => {
      const [team, page] = await Promise.all([
        dependencies.team(organization.id, person),
        dependencies.page(organization.slug),
      ]);
      if (!team) {
        return null;
      }
      const posted = new Set(
        Object.values(team.posted).map(({ recordId }) => recordId),
      );
      const own = team.offerings
        .filter(({ kind }) => kind === "job")
        .map((offering): AgentRole => {
          const standing = team.posted[offering.id]?.standing;
          const id = mayChange ? { id: offering.id } : {};
          const link = publicPageUrl(postedJobPath(organization, offering));
          if (!standing) {
            return offering.state === "closed"
              ? {
                  ...id,
                  title: offering.title,
                  state: "closed",
                  standing: "closed",
                  link: null,
                }
              : {
                  ...id,
                  title: offering.title,
                  state: "draft",
                  standing: "a draft only your team sees",
                  link: null,
                };
          }
          return {
            ...id,
            title: offering.title,
            state:
              standing.state === "live" || standing.state === "asked"
                ? "posted"
                : standing.state,
            standing: standingLine(standing),
            link,
          };
        });
      const listed = (page?.jobs ?? [])
        .filter(({ recordId }) => !posted.has(recordId))
        .map((job): AgentRole => {
          const said = team.answers[job.recordId];
          return {
            title: job.title,
            state: "listed",
            standing: said
              ? `${ANSWER_LABELS[said.answer].toLowerCase()}, said ${shortDay(said.at)}`
              : "read from its listing; nobody has said if it’s still open",
            link: publicPageUrl(job.href),
          };
        });
      const answer: AgentOrganization = {
        id: organization.id,
        name: organization.displayName,
        page: pageOf(organization),
        roles: [...own, ...listed],
      };
      return mayChange
        ? { ...answer, mayChange: await mayChange(organization.id) }
        : answer;
    }),
  );
  return read.filter((organization) => organization !== null);
}

/** What each unread field needs, in words an agent can ask its person. */
const NEEDED = new Map([
  ["title", "the job's title"],
  ["description", "what the person will do"],
  ["pay", "what it pays, as the employer states it"],
  ["apply", "where people apply: a link, an email or a phone number"],
]);

/**
 * Saves a job as a draft on the Organization's page. It says only what the
 * person or their posting said: anything missing comes back as a question,
 * and nothing is saved until every part is there.
 */
export async function draftAgentRole(
  person: NetworkSubject,
  draft: RoleDraft,
  dependencies: AgentRolesDependencies = defaults(),
): Promise<RoleDraftResult> {
  const kept = await dependencies.kept(person.uid);
  const organization = draft.organizationId
    ? kept.find(({ id }) => id === draft.organizationId)
    : kept.length === 1
      ? kept[0]
      : undefined;
  const unsaved = (
    missing: readonly string[],
    next: string,
  ): RoleDraftResult => ({ drafted: false, missing, next });
  if (!organization) {
    return kept.length === 0
      ? unsaved(
          [],
          `Your person keeps no organization's page yet. They post their first job themselves at ${publicPageUrl("/employers")}: a work email on the employer's own website puts it up at once.`,
        )
      : unsaved(
          ["which organization it is for (organizationId)"],
          "Read buffalo.roles for the ids, then call again.",
        );
  }
  const read = draft.pasted ? await dependencies.read(draft.pasted) : null;
  const posting = read?.status === "read" ? read.posting : null;
  const said = {
    title: draft.title ?? posting?.title?.value,
    description: draft.description ?? posting?.description,
    pay: draft.pay ?? posting?.pay?.value,
    location: draft.location ?? posting?.location?.value,
    apply: draft.apply ?? posting?.apply?.value,
  };
  const apply = said.apply ? readApply(said.apply) : null;
  const parsed = offeringFieldsSchema.safeParse({
    title: said.title ?? "",
    kind: "job",
    description: said.description ?? "",
    audience: "",
    action: "Apply",
    url: apply?.url ?? null,
    applyEmail: apply?.applyEmail ?? null,
    applyPhone: apply?.applyPhone ?? null,
    deadline: null,
    maintainerId: null,
    pay: said.pay ?? null,
    location: said.location ?? null,
  });
  if (!parsed.success) {
    const missing = new Set(
      parsed.error.issues.map((issue) => {
        const path = String(issue.path[0]);
        const field =
          path === "url" || path.startsWith("apply") ? "apply" : path;
        return NEEDED.get(field) ?? field;
      }),
    );
    return unsaved(
      [...missing],
      read?.status === "unread"
        ? "That link couldn't be read as one job. Paste the posting's words, or give each field."
        : "Ask your person for what is missing, never fill it in yourself, then call again. Nothing was saved.",
    );
  }
  const team = await dependencies.team(organization.id, person);
  // The same title drafted again is the same draft, changed.
  const earlier = team?.offerings.find(
    (offering) =>
      offering.state === "draft" &&
      offering.kind === "job" &&
      offering.title.toLowerCase() === parsed.data.title.toLowerCase(),
  );
  const saved = await dependencies.save(organization.id, person, {
    action: "save",
    id: earlier?.id,
    expectedRevision: earlier?.revision ?? 0,
    fields: parsed.data,
  });
  const page = pageOf(organization);
  return {
    drafted: true,
    role: {
      title: saved.title,
      description: saved.description,
      pay: saved.pay ?? null,
      location: saved.location ?? null,
      apply: saved.url ?? saved.applyEmail ?? saved.applyPhone ?? "",
    },
    post: page,
    next: `Show your person the draft and give them ${page}. It goes live when they press Post it there; only ${organization.displayName}'s team sees it until then.`,
  };
}

/**
 * The same choice of Organization a draft makes, then the whole list of
 * openings goes to `organizations/agentPosting`.
 */
export async function syncAgentRoles(
  person: NetworkSubject,
  agent: PostingAgent,
  request: RoleSync,
  sync: (
    organizationId: string,
    agent: PostingAgent,
    request: RoleSync,
  ) => Promise<RoleSyncResult>,
  kept: AgentRolesDependencies["kept"] = defaults().kept,
): Promise<RoleSyncResult> {
  const organizations = await kept(person.uid);
  const organization = request.organizationId
    ? organizations.find(({ id }) => id === request.organizationId)
    : organizations.length === 1
      ? organizations[0]
      : undefined;
  if (!organization) {
    throw new OrganizationTeamError(
      organizations.length > 1 && !request.organizationId
        ? "Say which organization (organizationId); buffalo.roles lists them."
        : "Organization unavailable.",
      404,
    );
  }
  return sync(organization.id, agent, request);
}

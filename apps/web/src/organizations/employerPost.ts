import "server-only";

import {
  findPublicOrganization,
  listPublicOrganizationProjections,
} from "./capabilities";
import { claimFromPage, type ClaimDoorDependencies } from "./claimDoor";
import {
  createOrganizationClaimRequestStore,
  OrganizationClaimRequestError,
} from "./claimRequests";
import {
  employerPostSchema,
  type EmployerPost,
  type EmployerPostResult,
} from "./employerPostContracts";
import { OrganizationTeamError } from "./managementErrors";
import { createOrganizationOfferings } from "./offerings";
import {
  requestedOrganization,
  requestedOrganizationIdentity,
  requestedOrganizationKey,
} from "./requestIdentity";

import { admittedToProfilesBeta } from "@/domain/profilesBeta";
import type {
  DoorIntentContext,
  DoorIntentHandler,
} from "@/emailDoor/contracts";
import { organizationPath } from "@/lib/pagePaths";
import type { OrganizationPublicProjectionV1 } from "@/organizationRecord/contracts";
import { createOrganizationRepository } from "@/organizationRecord/repository";

/**
 * A job written at `/employers`, posted by someone whose email is proven.
 * On the employer's team it goes live. On an unclaimed page a work email on
 * the employer's own domain takes the page and posts. Anyone else's waits on
 * their claim, and goes live when a person approves it.
 */

/** Where `/employers` says a job is waiting. */
export const EMPLOYER_POST_REVIEW_PATH = "/employers?sent=review";

export interface EmployerPostDependencies extends ClaimDoorDependencies {
  readonly listPublic: () => Promise<readonly OrganizationPublicProjectionV1[]>;
  readonly repository: Pick<
    ReturnType<typeof createOrganizationRepository>,
    "getBySlug"
  >;
  readonly offerings: Pick<
    ReturnType<typeof createOrganizationOfferings>,
    "post"
  >;
}

/** The listed Organization an employer's name means, exactly. */
export function organizationNamed(
  projections: readonly OrganizationPublicProjectionV1[],
  name: string,
): OrganizationPublicProjectionV1 | null {
  const key = requestedOrganizationKey(name);
  return key
    ? (projections.find(({ organization }) =>
        [organization.displayName, ...organization.aliases].some(
          (known) => requestedOrganizationKey(known) === key,
        ),
      ) ?? null)
    : null;
}

const waiting = (title: string, name: string): EmployerPostResult => ({
  status: "review",
  said: `${title} is with us. A person checks that you’re with ${name}, usually within a day, then it goes live.`,
  returnTo: EMPLOYER_POST_REVIEW_PATH,
});

export async function postEmployerJob(
  { employer, job }: EmployerPost,
  person: DoorIntentContext,
  dependencies: EmployerPostDependencies,
): Promise<EmployerPostResult> {
  const { title } = job.fields;
  const listed = organizationNamed(
    await dependencies.listPublic(),
    employer.name,
  );
  if (!listed) {
    return requestEmployer({ employer, job }, person, dependencies);
  }
  const { id, slug, displayName } = listed.organization;
  const page = organizationPath(slug);
  const live: EmployerPostResult = {
    status: "live",
    said: `${title} is live. Change or close it here any time.`,
    returnTo: page,
  };
  try {
    await dependencies.offerings.post(
      id,
      { ...person, emailVerified: true, isAdmin: false },
      job,
    );
    return live;
  } catch (error) {
    // 404: not on this employer's team, which is what the claim is for.
    if (!(error instanceof OrganizationTeamError && error.status === 404)) {
      throw error;
    }
  }
  const claim = await claimFromPage(
    { organizationId: id },
    person,
    dependencies,
    job,
  );
  switch (claim.kind) {
    case "granted":
      return live;
    case "pending":
    case "beta":
      return waiting(title, displayName);
    case "held":
    case "missing":
      return {
        status: "held",
        said: `${title} isn’t posted. Someone else keeps ${displayName}’s page: ask them to add you to its team, then post it there.`,
        returnTo: page,
      };
  }
}

/** An employer we don't list yet: a person checks it before anything shows. */
async function requestEmployer(
  { employer, job }: EmployerPost,
  person: DoorIntentContext,
  dependencies: EmployerPostDependencies,
): Promise<EmployerPostResult> {
  const now = dependencies.now();
  const { slug } = requestedOrganizationIdentity(employer.name);
  const organization =
    (await dependencies.repository.getBySlug(slug)) ??
    requestedOrganization(employer.name, employer.website, now.toISOString());
  try {
    await dependencies.store.createPending({
      organizationId: organization.id,
      organizationSlug: organization.slug,
      organizationRevision: organization.revision,
      organization,
      claimantSubjectId: person.uid,
      claimantEmail: person.email,
      reason: `Add organization: ${employer.name}\n\nPosted “${job.fields.title}” at /employers with the verified email ${person.email}.`,
      evidenceUrls: employer.website ? [employer.website] : [],
      posting: job,
      now,
    });
  } catch (error) {
    if (
      error instanceof OrganizationClaimRequestError &&
      ["unavailable", "already_exists", "conflict"].includes(error.code)
    ) {
      return {
        status: "held",
        said: `${job.fields.title} isn’t posted. We couldn’t add ${employer.name} under this email. Write to us and we’ll sort it out.`,
        returnTo: "/support",
      };
    }
    throw error;
  }
  return waiting(job.fields.title, employer.name);
}

export function employerPostDependencies(
  joinTeam: ClaimDoorDependencies["joinTeam"],
): EmployerPostDependencies {
  return {
    listPublic: listPublicOrganizationProjections,
    findOrganization: (organizationId) =>
      findPublicOrganization({ idOrSlug: organizationId }),
    repository: createOrganizationRepository(),
    offerings: createOrganizationOfferings(),
    store: createOrganizationClaimRequestStore(),
    admitted: (email) =>
      admittedToProfilesBeta({ email, emailVerified: true, isAdmin: false }),
    joinTeam,
    now: () => new Date(),
  };
}

/** The door intent, registered in `emailDoor/intents.ts`. */
export function jobPostDoor(
  joinTeam: ClaimDoorDependencies["joinTeam"],
): DoorIntentHandler {
  return async (payload, person) => {
    const parsed = employerPostSchema.safeParse(payload);
    if (!parsed.success) {
      return { said: "That job didn’t come through whole. Post it once more." };
    }
    const { said, returnTo } = await postEmployerJob(
      parsed.data,
      person,
      employerPostDependencies(joinTeam),
    );
    return { said, returnTo };
  };
}

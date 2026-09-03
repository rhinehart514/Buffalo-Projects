import {
  BUFFALO_MODULE_CONTRACT_VERSION,
  defineBuffaloModule,
  type BuffaloModuleManifest,
} from "@buffalo/module-contracts";

/**
 * Cohorts are a private-project module. Its public-summary record is a
 * deliberately separate projection, so registering the module never implies
 * that participant, invitation, grant, or meeting records are public.
 */
export const COHORTS_MODULE_MANIFEST = defineBuffaloModule({
  contractVersion: BUFFALO_MODULE_CONTRACT_VERSION,
  id: "cohorts",
  version: "1.0.0",
  description:
    "Private-first intentional continuation for groups that choose to continue together, meet virtually, or request an operator-approved Space.",
  records: [
    {
      id: "cohorts.cohort",
      version: "1.0.0",
      description:
        "A versioned group that intentionally continues together around a shared reason, rhythm, or responsibility.",
      stateClass: "private_project",
      canonicalOwner: "cohorts/contracts#CohortRecordV1",
      schema: "cohorts/contracts#cohortRecordSchema",
    },
    {
      id: "cohorts.participant",
      version: "1.0.0",
      description:
        "A private participant grant and participation preference record owned by one Cohort subject.",
      stateClass: "private_project",
      canonicalOwner: "cohorts/contracts#CohortParticipantV1",
      schema: "cohorts/contracts#cohortParticipantSchema",
    },
    {
      id: "cohorts.grant",
      version: "1.0.0",
      description:
        "A revocable resource-specific Cohort grant for a named Person or approved service.",
      stateClass: "private_project",
      canonicalOwner: "cohorts/contracts#CohortGrantV1",
      schema: "cohorts/contracts#cohortGrantSchema",
    },
    {
      id: "cohorts.invitation",
      version: "1.0.0",
      description:
        "A private, expiring, single-use invitation whose bearer token is never stored.",
      stateClass: "private_project",
      canonicalOwner: "cohorts/contracts#CohortInvitationV1",
      schema: "cohorts/contracts#cohortInvitationSchema",
    },
    {
      id: "cohorts.meeting",
      version: "1.0.0",
      description:
        "A private virtual or physical meeting coordination record with a protected meeting link.",
      stateClass: "private_project",
      canonicalOwner: "cohorts/contracts#CohortMeetingV1",
      schema: "cohorts/contracts#cohortMeetingSchema",
    },
    {
      id: "cohorts.space-request",
      version: "1.0.0",
      description:
        "A privacy-minimized request from a Cohort to an independently operated Space.",
      stateClass: "private_project",
      canonicalOwner: "cohorts/contracts#CohortSpaceRequestV1",
      schema: "cohorts/contracts#cohortSpaceRequestSchema",
    },
    {
      id: "cohorts.revision",
      version: "1.0.0",
      description:
        "A private aggregate revision receipt used for optimistic concurrency and recovery.",
      stateClass: "private_project",
      canonicalOwner: "cohorts/contracts#CohortRevisionV1",
      schema: "cohorts/contracts#cohortRevisionSchema",
    },
    {
      id: "cohorts.public-summary",
      version: "1.0.0",
      description:
        "An intentionally public Cohort summary that excludes roster, contact, grant, invitation, and meeting-link data.",
      stateClass: "read_projection",
      canonicalOwner: "cohorts/projections#CohortPublicSummaryV1",
      schema: "cohorts/projections#isPublicCohortSummaryProjection",
    },
  ],
  sources: [],
  changes: [],
  capabilities: [
    {
      id: "cohorts.create",
      version: "1.0.0",
      description: "Create a private forming Cohort without a Builder profile.",
      records: ["cohorts.cohort", "cohorts.participant", "cohorts.grant"],
      input: "cohorts/contracts#CohortCreateCommandV1",
      output: "cohorts/contracts#CohortRecordV1",
      implementation: "cohorts/capabilities#createCohort",
      requiredPermissions: ["cohorts/policy#canRolePerform"],
    },
    {
      id: "cohorts.read-private",
      version: "1.0.0",
      description:
        "Read a private Cohort projection after a current resource grant check.",
      records: [
        "cohorts.cohort",
        "cohorts.participant",
        "cohorts.meeting",
        "cohorts.space-request",
      ],
      input: "cohorts/contracts#CohortRecordV1",
      output: "cohorts/projections#CohortPrivateProjectionV1",
      implementation: "cohorts/capabilities#getPrivateCohort",
      requiredPermissions: ["cohorts/policy#canRolePerform"],
    },
    {
      id: "cohorts.update",
      version: "1.0.0",
      description:
        "Update authored Cohort fields with an expected aggregate revision.",
      records: ["cohorts.cohort"],
      input: "cohorts/contracts#CohortUpdateCommandV1",
      output: "cohorts/contracts#CohortRecordV1",
      implementation: "cohorts/capabilities#updateCohort",
      requiredPermissions: ["cohorts/policy#canRolePerform"],
    },
    {
      id: "cohorts.invite",
      version: "1.0.0",
      description:
        "Issue an expiring, single-use invitation without persisting its bearer token.",
      records: ["cohorts.invitation", "cohorts.grant", "cohorts.participant"],
      input: "cohorts/capabilities#InviteParticipantCapabilityInput",
      output: "cohorts/capabilities#CreatedInvitation",
      implementation: "cohorts/capabilities#inviteParticipant",
      requiredPermissions: ["cohorts/policy#canRolePerform"],
    },
    {
      id: "cohorts.accept-invitation",
      version: "1.0.0",
      description:
        "Consume a valid invitation and create one participant/grant pair atomically.",
      records: ["cohorts.invitation", "cohorts.participant", "cohorts.grant"],
      input: "cohorts/repository#CohortInvitationAcceptanceInput",
      output: "cohorts/repository#CohortInvitationAcceptanceResult",
      implementation: "cohorts/capabilities#acceptInvitation",
      requiredPermissions: ["cohorts/policy#canAcceptInvitation"],
    },
    {
      id: "cohorts.create-meeting",
      version: "1.0.0",
      description:
        "Coordinate private external or first-party Cohort meetings.",
      records: ["cohorts.meeting", "cohorts.cohort"],
      input: "cohorts/contracts#CohortMeetingCreateCommandV1",
      output: "cohorts/contracts#CohortMeetingV1",
      implementation: "cohorts/capabilities#createMeeting",
      requiredPermissions: ["cohorts/policy#canRolePerform"],
    },
    {
      id: "cohorts.request-space",
      version: "1.0.0",
      description:
        "Request a Space with approximate size and operating needs, without a roster or private work dossier.",
      records: ["cohorts.space-request", "cohorts.cohort"],
      input: "cohorts/contracts#CohortSpaceRequestCreateCommandV1",
      output: "cohorts/contracts#CohortSpaceRequestV1",
      implementation: "cohorts/capabilities#requestSpace",
      requiredPermissions: ["cohorts/policy#canRolePerform"],
    },
    {
      id: "cohorts.find-public-summary",
      version: "1.0.0",
      description: "Find an intentionally public Cohort summary by id or slug.",
      records: ["cohorts.cohort", "cohorts.public-summary"],
      input: "cohorts/contracts#CohortRecordV1",
      output: "cohorts/projections#CohortPublicSummaryV1",
      implementation: "cohorts/capabilities#getPublicCohortProjection",
      requiredPermissions: [],
    },
    {
      id: "cohorts.export",
      version: "1.0.0",
      description:
        "Export only the Cohort records the current role is allowed to take.",
      records: [
        "cohorts.cohort",
        "cohorts.participant",
        "cohorts.meeting",
        "cohorts.space-request",
      ],
      input: "cohorts/contracts#CohortRecordV1",
      output: "cohorts/contracts#CohortExportV1",
      implementation: "cohorts/capabilities#exportCohortForSubject",
      requiredPermissions: ["cohorts/policy#canRolePerform"],
    },
  ],
  // Cohort projections exist, but their current functions accept domain
  // records rather than CompiledSurface values. Do not register a renderer
  // until a shared-slot adapter exists.
  renderers: [],
  policies: [
    {
      id: "cohorts.lifecycle-policy",
      version: "1.0.0",
      description:
        "Require intentional continuation before activation and keep closed Cohorts terminal.",
      appliesTo: ["cohorts.cohort", "cohorts.participant"],
      policy: "cohorts/policy#assertCanActivateCohort",
    },
    {
      id: "cohorts.privacy-policy",
      version: "1.0.0",
      description:
        "Keep Cohorts private by default and compile only chosen public summaries.",
      appliesTo: ["cohorts.public-summary", "cohorts.cohort"],
      policy: "cohorts/policy#isPublicCohortSummary",
    },
  ],
  evaluations: [
    {
      id: "cohorts.authorization-evaluation",
      version: "1.0.0",
      description:
        "Checks resource-specific grant enforcement, private projection leakage, invitation single use, and export boundaries.",
      targets: [
        "cohorts.cohort",
        "cohorts.participant",
        "cohorts.grant",
        "cohorts.invitation",
        "cohorts.meeting",
        "cohorts.space-request",
        "cohorts.public-summary",
      ],
      suite: "cohorts/policy#assertRoleCanPerform",
    },
  ],
} as const satisfies BuffaloModuleManifest);

export const COHORT_MODULE_MANIFEST = COHORTS_MODULE_MANIFEST;

import { BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES } from "./capabilityReferences";

import {
  acceptInvitation,
  createCohort,
  createMeeting,
  exportCohortForSubject,
  getPrivateCohort,
  getPublicCohortProjection,
  inviteParticipant,
  requestSpace,
  updateCohort,
} from "@/cohorts/capabilities";
import { findPublishedEvent } from "@/events/capabilities";
import { findPublishedOpening } from "@/jobs/capabilities";
import {
  authorizeOrganizationCapability,
  findPublicOrganization,
  publishOrganizationProjection,
  updateOrganizationAuthoredFields,
} from "@/organizations/capabilities";
import {
  findPublishedSpace,
  publishSpace,
  requestSpaceUse,
  updateSpace,
} from "@/spaces/capabilities";

export const AUTHORED_CAPABILITIES = Object.freeze({
  "jobs.find-opening": {
    implementation:
      BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES["jobs.find-opening"],
    run: findPublishedOpening,
  },
  "events.find": {
    implementation: BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES["events.find"],
    run: findPublishedEvent,
  },
  "organizations.find-public": {
    implementation:
      BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES["organizations.find-public"],
    run: findPublicOrganization,
  },
  "organizations.read-managed": {
    implementation:
      BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES[
        "organizations.read-managed"
      ],
    run: authorizeOrganizationCapability,
  },
  "organizations.maintain-authored-fields": {
    implementation:
      BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES[
        "organizations.maintain-authored-fields"
      ],
    run: updateOrganizationAuthoredFields,
  },
  "organizations.publish": {
    implementation:
      BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES["organizations.publish"],
    run: publishOrganizationProjection,
  },
  "spaces.find": {
    implementation: BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES["spaces.find"],
    run: findPublishedSpace,
  },
  "spaces.update": {
    implementation:
      BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES["spaces.update"],
    run: updateSpace,
  },
  "spaces.publish": {
    implementation:
      BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES["spaces.publish"],
    run: publishSpace,
  },
  "spaces.request-use": {
    implementation:
      BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES["spaces.request-use"],
    run: requestSpaceUse,
  },
  "cohorts.create": {
    implementation:
      BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES["cohorts.create"],
    run: createCohort,
  },
  "cohorts.read-private": {
    implementation:
      BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES["cohorts.read-private"],
    run: getPrivateCohort,
  },
  "cohorts.update": {
    implementation:
      BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES["cohorts.update"],
    run: updateCohort,
  },
  "cohorts.invite": {
    implementation:
      BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES["cohorts.invite"],
    run: inviteParticipant,
  },
  "cohorts.accept-invitation": {
    implementation:
      BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES["cohorts.accept-invitation"],
    run: acceptInvitation,
  },
  "cohorts.create-meeting": {
    implementation:
      BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES["cohorts.create-meeting"],
    run: createMeeting,
  },
  "cohorts.request-space": {
    implementation:
      BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES["cohorts.request-space"],
    run: requestSpace,
  },
  "cohorts.find-public-summary": {
    implementation:
      BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES[
        "cohorts.find-public-summary"
      ],
    run: getPublicCohortProjection,
  },
  "cohorts.export": {
    implementation:
      BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES["cohorts.export"],
    run: exportCohortForSubject,
  },
} as const);

type CapabilityBinding =
  (typeof AUTHORED_CAPABILITIES)[keyof typeof AUTHORED_CAPABILITIES];
export const BUFFALO_CAPABILITY_IMPLEMENTATIONS: Readonly<
  Record<string, CapabilityBinding["run"]>
> = Object.freeze(
  Object.fromEntries(
    Object.entries(AUTHORED_CAPABILITIES).map(([id, binding]) => [
      id,
      binding.run,
    ]),
  ),
);

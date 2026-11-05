export const BUFFALO_CAPABILITY_IMPLEMENTATION_REFERENCES = Object.freeze({
  "jobs.find-opening": "jobs/capabilities#findPublishedOpening",
  "events.find": "events/capabilities#findPublishedEvent",
  "organizations.find-public":
    "organizations/capabilities#findPublicOrganization",
  "organizations.read-managed":
    "organizations/capabilities#authorizeOrganizationCapability",
  "organizations.maintain-authored-fields":
    "organizations/capabilities#updateOrganizationAuthoredFields",
  "organizations.publish":
    "organizations/capabilities#publishOrganizationProjection",
  "spaces.find": "spaces/capabilities#findPublishedSpace",
  "spaces.update": "spaces/capabilities#updateSpace",
  "spaces.publish": "spaces/capabilities#publishSpace",
  "spaces.request-use": "spaces/capabilities#requestSpaceUse",
  "cohorts.create": "cohorts/capabilities#createCohort",
  "cohorts.read-private": "cohorts/capabilities#getPrivateCohort",
  "cohorts.update": "cohorts/capabilities#updateCohort",
  "cohorts.invite": "cohorts/capabilities#inviteParticipant",
  "cohorts.accept-invitation": "cohorts/capabilities#acceptInvitation",
  "cohorts.create-meeting": "cohorts/capabilities#createMeeting",
  "cohorts.request-space": "cohorts/capabilities#requestSpace",
  "cohorts.find-public-summary":
    "cohorts/capabilities#getPublicCohortProjection",
  "cohorts.export": "cohorts/capabilities#exportCohortForSubject",
});

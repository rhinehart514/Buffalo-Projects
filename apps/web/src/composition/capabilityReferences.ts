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
});

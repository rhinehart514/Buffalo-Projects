/** JSON representation returned by the admin Open Cohorts interest endpoint. */

interface CohortInterestBaseWire {
  id: string;
  source:
    | "open_cohorts_landing"
    | "legacy_waitlist_endpoint"
    | "legacy_waitlist_migration";
  createdAt: string;
  updatedAt: string;
  migratedAt?: string;
}

export type CohortInterestWire =
  | (CohortInterestBaseWire & {
      status: "active";
      email: string;
      exploration?: string;
      communicationConsent: true;
      communicationConsentAt: string;
      unsubscribedAt: null;
    })
  | (CohortInterestBaseWire & {
      status: "unsubscribed";
      unsubscribedAt: string;
    });

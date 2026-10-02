/** JSON representation returned by the admin cohort-interest endpoint. */

interface CohortInterestBaseWire {
  id: string;
  source:
    | "open_cohorts_landing"
    | "map_search"
    | "events_calendar"
    | "legacy_waitlist_endpoint"
    | "legacy_waitlist_migration"
    | "469_franklin";
  createdAt: string;
  updatedAt: string;
  migratedAt?: string;
}

export type CohortInterestWire =
  | (CohortInterestBaseWire & {
      status: "active" | "pending";
      email: string;
      name?: string;
      groups?: Array<"startup" | "business">;
      exploration?: string;
      accessNeeds?: string;
      experience?: "new" | "experimenting" | "building";
      participation?: "in_person" | "virtual" | "either";
      availability?: Array<
        | "tuesday_evening"
        | "wednesday_evening"
        | "thursday_evening"
        | "weekday_morning"
        | "weekday_afternoon"
        | "weekday_evening"
        | "weekend"
        | "flexible"
        | "other"
      >;
      communicationConsent?: true;
      communicationConsentAt?: string;
      unsubscribedAt: null;
    })
  | (CohortInterestBaseWire & {
      status: "unsubscribed";
      unsubscribedAt: string;
    });

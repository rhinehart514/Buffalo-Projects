import { z } from "zod";

import type { PublicSearchIntent } from "@/map/searchContract";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SAVED-SEARCH ALERTS
// Firestore (server-owned; browsers go through /api/alerts):
//   builders/{uid}/savedSearches/{searchId}   SavedSearch
//   builders/{uid}/privateContext/alerts      AlertPreferences
// No preferences document means no email: alerts are opt-in.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const MAX_SAVED_SEARCHES = 10;

/** Where people review and remove their saved searches. */
export const MANAGE_ALERTS_PATH = "/app/settings#alerts";

/** Saved searches alert on what the refresh adds: jobs and events. */
export const ALERT_LAYERS = ["job", "event"] as const;
export type AlertLayer = (typeof ALERT_LAYERS)[number];

export const DIGEST_FREQUENCIES = ["daily", "weekly", "off"] as const;
export type DigestFrequency = (typeof DIGEST_FREQUENCIES)[number];

const layer = z.enum(["job", "event", "place"]);

/**
 * The interpreted intent exactly as search produced it. `satisfies` keeps
 * this in step with `PublicSearchIntent`: a field added there fails tsc here.
 */
export const SavedSearchIntentSchema = z.object({
  query: z.string(),
  semanticQuery: z.string(),
  goal: z.enum(["find", "make"]),
  requestedLayers: z.array(layer),
  summary: z.string(),
  terms: z.array(z.string()),
  roleTerms: z.array(z.string()),
  locations: z.array(z.string()),
  sectors: z.array(z.string()),
  workModes: z.array(z.string()),
  employmentTypes: z.array(z.string()),
  excludedTerms: z.array(z.string()),
  minimumAnnualPay: z.number().nullable(),
  entryLevel: z.boolean(),
  noDegree: z.boolean(),
  beginnerFriendly: z.boolean(),
  criteria: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      value: z.string(),
      strength: z.enum(["required", "preferred"]),
    }),
  ),
}) satisfies z.ZodType<PublicSearchIntent>;

export const SavedSearchSchema = z.object({
  id: z.string().min(1),
  query: z.string().min(1).max(240),
  intent: SavedSearchIntentSchema,
  /** `jev` when Jev interpreted the query; `local` is upgraded by the digest. */
  mode: z.enum(["jev", "local"]),
  layers: z.array(z.enum(ALERT_LAYERS)).min(1),
  createdAt: z.iso.datetime(),
});
export type SavedSearch = z.infer<typeof SavedSearchSchema>;

export const AlertPreferencesSchema = z.object({
  /** How often new matches for saved searches are emailed. */
  frequency: z.enum(DIGEST_FREQUENCIES),
  /** Email when an event the person saved moves, changes venue, or is cancelled. */
  savedEventAlerts: z.boolean(),
  /**
   * The first-seen ledger time through which new records have been checked
   * for this person. Ledger time, not wall-clock time, so it compares with
   * `firstSeenAt` directly; frequency changes never resend old matches.
   */
  checkedThrough: z.iso.datetime().nullable(),
  updatedAt: z.iso.datetime(),
});
export type AlertPreferences = z.infer<typeof AlertPreferencesSchema>;

/** What a person sees before they have chosen anything: nothing is sent. */
export const OPTED_OUT: Omit<AlertPreferences, "updatedAt"> = {
  frequency: "off",
  savedEventAlerts: false,
  checkedThrough: null,
};

export const AlertsMutationSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("save-search"),
    query: z.string().trim().min(2).max(240),
    layers: z
      .array(z.enum(ALERT_LAYERS))
      .min(1)
      .max(ALERT_LAYERS.length)
      .transform((layers) => [...new Set(layers)]),
  }),
  z.object({
    action: z.literal("remove-search"),
    id: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/u),
  }),
  z.object({
    action: z.literal("preferences"),
    frequency: z.enum(DIGEST_FREQUENCIES),
    savedEventAlerts: z.boolean(),
  }),
]);
export type AlertsMutation = z.infer<typeof AlertsMutationSchema>;

/** What GET /api/alerts returns to the signed-in owner. */
export interface AlertsView {
  searches: Array<
    Pick<SavedSearch, "id" | "query" | "layers" | "createdAt"> & {
      interpretation: string;
    }
  >;
  preferences: Pick<AlertPreferences, "frequency" | "savedEventAlerts">;
}

export const AlertsViewSchema = z.object({
  searches: z.array(
    SavedSearchSchema.pick({
      id: true,
      query: true,
      layers: true,
      createdAt: true,
    }).extend({
      interpretation: z.string(),
    }),
  ),
  preferences: AlertPreferencesSchema.pick({
    frequency: true,
    savedEventAlerts: true,
  }),
}) satisfies z.ZodType<AlertsView>;

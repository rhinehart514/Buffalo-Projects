import type { PersonalData } from "@/domain/personalData";

/** Who and which exchange a link opens. */
export const EXCHANGE_LINKS_COLLECTION = "exchangeLinks";
/** Set when someone else moved on one of the person's exchanges. */
export const EXCHANGE_ATTENTION_COLLECTION = "exchangeAttention";

/**
 * The exchanges themselves live under `builders/{uid}`. A pooled question
 * (`jobAsks`) holds several people, so `leavePools` takes one out of it.
 */
export const EXCHANGES_PERSONAL_DATA: PersonalData = {
  documents: [EXCHANGE_ATTENTION_COLLECTION],
  linked: [{ collection: EXCHANGE_LINKS_COLLECTION, fields: ["uid"] }],
};

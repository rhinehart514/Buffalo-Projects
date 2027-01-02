import type { LinkedCollection, PersonalData } from "@/domain/personalData";
import { RECORD_COLLECTIONS } from "@/projectRecord/collectionsStore";

type RecordCollection = keyof typeof RECORD_COLLECTIONS;

/** What one collection of the project record keeps about a person, and how it leaves. */
type RecordHolding =
  /** One document per person, named by their account id: deleted. */
  | { readonly person: "document" }
  /** Documents that are the person's own: deleted. */
  | ({ readonly person: "linked" } & Omit<LinkedCollection, "collection">)
  /**
   * Shared with other people, or not found by one field: `leaveProjectRecords`
   * or `departTeams` takes the person out. recordPersonalData.test.ts runs both.
   */
  | {
      readonly person: "takenOut";
      /** What still names them. Whether it should is an open decision. */
      readonly keeps?: string;
    }
  /** Still names the person afterwards. Whether it should is an open decision. */
  | { readonly person: "stays"; readonly why: string }
  | { readonly person: "none"; readonly why: string };

/**
 * Every collection of the project record, and what account deletion does with
 * it. A new collection fails the typecheck until it has an answer here.
 */
export const RECORD_HOLDINGS: Record<RecordCollection, RecordHolding> = {
  projects: { person: "takenOut", keeps: "who started it" },
  boards: { person: "takenOut" },
  boardAccess: { person: "takenOut" },
  briefReads: {
    person: "takenOut",
    keeps: "retired; theirs on a project they reached only through a board",
  },
  signals: {
    person: "takenOut",
    keeps: "who did it, in news for someone else, until it expires",
  },
  handoffs: { person: "takenOut" },
  handoffRules: { person: "takenOut" },
  handoffRoutes: { person: "takenOut" },
  teamLinks: { person: "takenOut" },
  starters: { person: "takenOut" },

  // `leaveProjectRecords` deletes most of these first, so nothing acts as the
  // person in between; an agent key it only switches off.
  agentKeys: { person: "linked", fields: ["holderId"] },
  agentCalls: { person: "document" },
  inbox: { person: "linked", fields: ["holderId"] },
  delivered: {
    person: "linked",
    fields: ["holderId"],
    shownAs: "finishedHandoffs",
  },
  joins: { person: "linked", fields: ["uid"] },
  // The files go by their folder, `ACCOUNT_STORAGE_PREFIXES` in deletion.ts.
  photos: { person: "linked", fields: ["addedBy"], shownAs: "photos" },
  oauthCodes: { person: "linked", fields: ["holderId"] },
  sourceSecrets: { person: "linked", fields: ["holderId"] },
  // One on a project others keep stops opening once its owner is gone, so it
  // goes rather than keep their id.
  shareLinks: {
    person: "linked",
    fields: ["ownerUid"],
    shownAs: "shareLinks",
  },
  // The page they opened and the orders sent to it, with the buyers' contacts.
  orderPages: { person: "linked", fields: ["ownerUid"] },
  orders: { person: "linked", fields: ["ownerUid"], shownAs: "orders" },

  scoutAnswers: { person: "linked", fields: ["uid"], shownAs: "scoutAnswers" },
  // An agent app's address; it is asked for again when the app reconnects.
  eventCalls: { person: "linked", fields: ["uid"] },

  sources: {
    person: "stays",
    why: "who attached it, on a project others keep",
  },
  events: { person: "stays", why: "who did it, on a project others keep" },
  latest: { person: "stays", why: "the newest events, copied" },
  loops: { person: "stays", why: "retired; who opened and held an item" },
  state: {
    person: "stays",
    why: "whose agents were at work, until the project is next read",
  },
  cursors: { person: "stays", why: "when they last looked at a project" },
  handoffRuleAsks: {
    person: "stays",
    why: "whose agent asked for a rule they never answered",
  },

  sourceKeys: { person: "none", why: "which project holds an address" },
  outsideBudget: { person: "none", why: "a count, under a hash" },
  added: { person: "none", why: "listings, without who added them" },
  oauthClients: { person: "none", why: "apps" },
  lineage: { person: "none", why: "which project came from which" },
  scouts: { person: "none", why: "what a project looks for" },
  cards: { person: "none", why: "a project's public card" },
  handoffRuleRuns: { person: "none", why: "counts per project" },
};

const holdings = new Map(Object.entries(RECORD_HOLDINGS));

export const RECORD_PERSONAL_DATA: PersonalData = {
  documents: [
    "recordRepoCandidates", // repositories offered to the person to add
    ...Object.entries(RECORD_COLLECTIONS).flatMap(([key, collection]) =>
      holdings.get(key)?.person === "document" ? [collection] : [],
    ),
  ],
  linked: Object.entries(RECORD_COLLECTIONS).flatMap(([key, collection]) => {
    const holding = holdings.get(key);
    return holding?.person === "linked"
      ? [{ collection, fields: holding.fields, shownAs: holding.shownAs }]
      : [];
  }),
};

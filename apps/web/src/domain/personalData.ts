/**
 * What one owner keeps about a person. Each folder that stores personal data
 * says so in its own `personalData.ts`; account deletion and its preview read
 * those lists (`account/deletion.ts`), so what an owner declares is deleted
 * and counted. Subcollections of `builders/{uid}` go with that document and
 * need no entry.
 */
export interface PersonalData {
  /** Collections with one document per person, named by their account id. */
  readonly documents?: readonly string[];
  /** Collections whose documents hold an account id in a field. */
  readonly linked?: readonly LinkedCollection[];
  /** Collections kept by address (`email`, normalized) instead of account. */
  readonly byEmail?: readonly string[];
}

export interface LinkedCollection {
  readonly collection: string;
  /** A document goes when any of these fields is the account's id. */
  readonly fields: readonly string[];
  /** Which line of the deletion preview counts them; none are shown otherwise. */
  readonly shownAs?: "follows" | "organizationRequests" | "shareLinks";
}

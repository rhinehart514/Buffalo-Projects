import type { AccountKept } from "@buffalo/schema";

/**
 * What one owner keeps about a person. Each folder that stores personal data
 * says so in its own `personalData.ts`; account deletion and its preview read
 * those lists (`account/deletion.ts`), so what an owner declares is deleted
 * and counted. Subcollections of `builders/{uid}` are deleted with that
 * document without an entry; count one in `account/deletionPreview.ts`.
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
  /**
   * The line of `accountKeptSchema` that counts them. Without one,
   * `personalData.test.ts` asks why the person isn't told.
   */
  readonly shownAs?: LinkedCount;
}

/** The lines counted from the lists here, by a field that holds the account's id. */
export type LinkedCount = Extract<
  keyof AccountKept,
  | "follows"
  | "organizationRequests"
  | "shareLinks"
  | "orders"
  | "scoutAnswers"
  | "nights"
  | "finishedHandoffs"
  | "photos"
>;

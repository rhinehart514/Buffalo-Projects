import type { DocumentData, Firestore } from "firebase-admin/firestore";

import {
  confirmSearch,
  EMAIL_SUBSCRIPTIONS_COLLECTION,
  emailSubscriberIdFromUid,
  EmailSubscriptionSchema,
  removeEmailSearch,
  requestSignup,
  setEmailFrequency,
  toDigestSubscriber,
  unsubscribeAll,
  type ConfirmOutcome,
  type EmailFrequency,
  type EmailSubscription,
  type SignupOutcome,
  type SignupRequest,
} from "./emailSubscriptions";
import type { Subscriber } from "./store";

import type { PublicSearchMode } from "@/map/publicSearch";
import type { PublicSearchIntent } from "@/map/searchContract";
import { logger } from "@/utils/logger";

/** Email-only alert subscriptions; every write applies a pure transition. */
export interface EmailAlertsStore {
  read(subscriberId: string): Promise<EmailSubscription | null>;
  requestSignup(
    subscriberId: string,
    request: SignupRequest,
    now: Date,
  ): Promise<SignupOutcome>;
  confirm(
    subscriberId: string,
    searchId: string,
    issuedAtMs: number,
    now: Date,
  ): Promise<ConfirmOutcome>;
  unsubscribe(subscriberId: string, now: Date): Promise<void>;
  removeSearch(
    subscriberId: string,
    searchId: string,
    now: Date,
  ): Promise<void>;
  setFrequency(
    subscriberId: string,
    frequency: EmailFrequency,
    now: Date,
  ): Promise<void>;
  /** Active addresses with at least one confirmed search. */
  loadSubscribers(): Promise<Subscriber[]>;
  /** Digest uid to address, for active subscriptions only. */
  recipients(uids: readonly string[]): Promise<Map<string, string>>;
  markChecked(subscriberId: string, through: string): Promise<void>;
  updateSearchIntent(
    subscriberId: string,
    searchId: string,
    intent: PublicSearchIntent,
    mode: PublicSearchMode,
  ): Promise<void>;
}

function parse(
  id: string,
  data: DocumentData | undefined,
): EmailSubscription | null {
  if (data === undefined) {
    return null;
  }
  const parsed = EmailSubscriptionSchema.safeParse(data);
  if (!parsed.success) {
    logger.warn("Skipping an unreadable email alert subscription", { id });
    return null;
  }
  return parsed.data;
}

export function firestoreEmailAlertsStore(db: Firestore): EmailAlertsStore {
  // Resolved per call, so building the store never touches Firebase.
  const collection = () => db.collection(EMAIL_SUBSCRIPTIONS_COLLECTION);

  /** Read, transform, and write one subscription in a transaction. */
  async function update<T>(
    subscriberId: string,
    change: (current: EmailSubscription | null) => {
      next: EmailSubscription | null;
      result: T;
    },
  ): Promise<T> {
    const ref = collection().doc(subscriberId);
    return db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      const { next, result } = change(parse(subscriberId, snapshot.data()));
      if (next) {
        transaction.set(ref, EmailSubscriptionSchema.parse(next));
      }
      return result;
    });
  }

  return {
    async read(subscriberId) {
      const snapshot = await collection().doc(subscriberId).get();
      return parse(subscriberId, snapshot.data());
    },

    requestSignup(subscriberId, request, now) {
      return update(subscriberId, (current) => {
        const { next, outcome } = requestSignup(current, request, now);
        return { next, result: outcome };
      });
    },

    confirm(subscriberId, searchId, issuedAtMs, now) {
      return update(subscriberId, (current) => {
        const { next, outcome } = confirmSearch(
          current,
          searchId,
          issuedAtMs,
          now,
        );
        return { next, result: outcome };
      });
    },

    unsubscribe(subscriberId, now) {
      return update(subscriberId, (current) => ({
        next: current ? unsubscribeAll(current, now) : null,
        result: undefined,
      }));
    },

    removeSearch(subscriberId, searchId, now) {
      return update(subscriberId, (current) => ({
        next:
          current && current.status !== "unsubscribed"
            ? removeEmailSearch(current, searchId, now)
            : null,
        result: undefined,
      }));
    },

    setFrequency(subscriberId, frequency, now) {
      return update(subscriberId, (current) => ({
        next:
          current && current.status === "active"
            ? setEmailFrequency(current, frequency, now)
            : null,
        result: undefined,
      }));
    },

    async loadSubscribers() {
      const snapshot = await collection().where("status", "==", "active").get();
      return snapshot.docs.flatMap((doc) => {
        const subscription = parse(doc.id, doc.data());
        const subscriber = subscription
          ? toDigestSubscriber(doc.id, subscription)
          : null;
        return subscriber ? [subscriber] : [];
      });
    },

    async recipients(uids) {
      const ids = uids.flatMap((uid) => {
        const id = emailSubscriberIdFromUid(uid);
        return id ? [{ uid, id }] : [];
      });
      const snapshots = ids.length
        ? await db.getAll(...ids.map(({ id }) => collection().doc(id)))
        : [];
      const addresses = new Map<string, string>();
      snapshots.forEach((snapshot, index) => {
        const entry = ids[index];
        const subscription = entry ? parse(entry.id, snapshot.data()) : null;
        if (entry && subscription?.status === "active" && subscription.email) {
          addresses.set(entry.uid, subscription.email);
        }
      });
      return addresses;
    },

    async markChecked(subscriberId, through) {
      await collection().doc(subscriberId).update({ checkedThrough: through });
    },

    updateSearchIntent(subscriberId, searchId, intent, mode) {
      return update(subscriberId, (current) => ({
        next: current
          ? {
              ...current,
              searches: current.searches.map((search) =>
                search.id === searchId ? { ...search, intent, mode } : search,
              ),
            }
          : null,
        result: undefined,
      }));
    },
  };
}

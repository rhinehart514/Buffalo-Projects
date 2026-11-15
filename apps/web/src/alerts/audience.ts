import {
  MANAGE_ALERTS_PATH,
  type AlertPreferences,
  type SavedSearch,
} from "./contracts";
import type { DigestLinks } from "./email";
import { emailSubscriberIdFromUid } from "./emailSubscriptions";
import type { EmailAlertsStore } from "./emailSubscriptionStore";
import type { AlertsStore, Subscriber } from "./store";
import {
  createEmailSubscriberToken,
  createUnsubscribeToken,
} from "./unsubscribeToken";

export type DigestRecipient =
  | { kind: "builder"; uid: string }
  | { kind: "email"; uid: string; subscriberId: string };

/** The existing uid string stays in reports and links; routing decodes it only here. */
function recipientIdentity(uid: string): DigestRecipient {
  const subscriberId = emailSubscriberIdFromUid(uid);
  return subscriberId
    ? { kind: "email", uid, subscriberId }
    : { kind: "builder", uid };
}

/** Placeholder token in dry runs, so no live link reaches an artifact. */
const DRY_RUN_TOKEN = "dry-run";

/**
 * Everyone the digest writes to: Builders with saved searches and
 * email-only subscribers who confirmed from their inbox. Each operation is
 * routed to the store that owns the uid.
 */
export function digestAudience({
  builders,
  email,
  site,
  dryRun,
}: {
  builders: Pick<
    AlertsStore,
    | "loadSubscribers"
    | "recipients"
    | "markChecked"
    | "updateSearchIntent"
    | "readPreferences"
  >;
  email: Pick<
    EmailAlertsStore,
    "loadSubscribers" | "recipients" | "markChecked" | "updateSearchIntent"
  >;
  site: string;
  dryRun: boolean;
}) {
  const recipients = new Map<string, DigestRecipient>();
  const recipient = (uid: string) => {
    const known = recipients.get(uid);
    if (known) {
      return known;
    }
    const identity = recipientIdentity(uid);
    recipients.set(uid, identity);
    return identity;
  };
  return {
    async loadSubscribers(
      savedEventIds: readonly string[],
    ): Promise<Subscriber[]> {
      const [fromBuilders, fromEmail] = await Promise.all([
        builders.loadSubscribers(savedEventIds),
        email.loadSubscribers(),
      ]);
      for (const subscriber of fromBuilders) {
        recipients.set(subscriber.uid, {
          kind: "builder",
          uid: subscriber.uid,
        });
      }
      for (const subscriber of fromEmail) {
        recipients.set(subscriber.uid, recipientIdentity(subscriber.uid));
      }
      return [...fromBuilders, ...fromEmail];
    },

    /** Alert settings of Builders, by uid; people who never chose are absent. */
    async preferencesOf(
      uids: readonly string[],
    ): Promise<Map<string, AlertPreferences>> {
      const found = await Promise.all(
        uids
          .filter((uid) => recipient(uid).kind === "builder")
          .map(
            async (uid) => [uid, await builders.readPreferences(uid)] as const,
          ),
      );
      return new Map(
        found.flatMap(([uid, preferences]) =>
          preferences ? [[uid, preferences] as const] : [],
        ),
      );
    },

    async recipients(uids: readonly string[]): Promise<Map<string, string>> {
      const emailUids = uids.filter((uid) => recipient(uid).kind === "email");
      const builderUids = uids.filter(
        (uid) => recipient(uid).kind === "builder",
      );
      const [fromBuilders, fromEmail] = await Promise.all([
        builderUids.length ? builders.recipients(builderUids) : new Map(),
        emailUids.length ? email.recipients(emailUids) : new Map(),
      ]);
      return new Map<string, string>([...fromBuilders, ...fromEmail]);
    },

    markChecked(uid: string, through: string): Promise<void> {
      const identity = recipient(uid);
      return identity.kind === "email"
        ? email.markChecked(identity.subscriberId, through)
        : builders.markChecked(uid, through);
    },

    updateSearchIntent(uid: string, search: SavedSearch): Promise<void> {
      const identity = recipient(uid);
      return identity.kind === "email"
        ? email.updateSearchIntent(
            identity.subscriberId,
            search.id,
            search.intent,
            search.mode,
          )
        : builders.updateSearchIntent(
            uid,
            search.id,
            search.intent,
            search.mode,
          );
    },

    links(uid: string): Omit<DigestLinks, "site"> {
      const identity = recipient(uid);
      if (identity.kind === "email") {
        const token = dryRun
          ? DRY_RUN_TOKEN
          : createEmailSubscriberToken(identity.subscriberId);
        return {
          unsubscribe: `${site}/api/alerts/unsubscribe/${token}`,
          manage: `${site}/api/alerts/manage/${token}`,
        };
      }
      const token = dryRun ? DRY_RUN_TOKEN : createUnsubscribeToken(uid);
      return {
        unsubscribe: `${site}/api/alerts/unsubscribe/${token}`,
        manage: `${site}${MANAGE_ALERTS_PATH}`,
      };
    },
  };
}

import { MANAGE_ALERTS_PATH, type SavedSearch } from "./contracts";
import type { DigestLinks } from "./email";
import { emailSubscriberIdFromUid } from "./emailSubscriptions";
import type { EmailAlertsStore } from "./emailSubscriptionStore";
import type { AlertsStore, Subscriber } from "./store";
import {
  createEmailSubscriberToken,
  createUnsubscribeToken,
} from "./unsubscribeToken";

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
    "loadSubscribers" | "recipients" | "markChecked" | "updateSearchIntent"
  >;
  email: Pick<
    EmailAlertsStore,
    "loadSubscribers" | "recipients" | "markChecked" | "updateSearchIntent"
  >;
  site: string;
  dryRun: boolean;
}) {
  return {
    async loadSubscribers(
      savedEventIds: readonly string[],
    ): Promise<Subscriber[]> {
      const [fromBuilders, fromEmail] = await Promise.all([
        builders.loadSubscribers(savedEventIds),
        email.loadSubscribers(),
      ]);
      return [...fromBuilders, ...fromEmail];
    },

    async recipients(uids: readonly string[]): Promise<Map<string, string>> {
      const emailUids = uids.filter((uid) => emailSubscriberIdFromUid(uid));
      const builderUids = uids.filter((uid) => !emailSubscriberIdFromUid(uid));
      const [fromBuilders, fromEmail] = await Promise.all([
        builderUids.length ? builders.recipients(builderUids) : new Map(),
        emailUids.length ? email.recipients(emailUids) : new Map(),
      ]);
      return new Map<string, string>([...fromBuilders, ...fromEmail]);
    },

    markChecked(uid: string, through: string): Promise<void> {
      const id = emailSubscriberIdFromUid(uid);
      return id
        ? email.markChecked(id, through)
        : builders.markChecked(uid, through);
    },

    updateSearchIntent(uid: string, search: SavedSearch): Promise<void> {
      const id = emailSubscriberIdFromUid(uid);
      return id
        ? email.updateSearchIntent(id, search.id, search.intent, search.mode)
        : builders.updateSearchIntent(
            uid,
            search.id,
            search.intent,
            search.mode,
          );
    },

    links(uid: string): Omit<DigestLinks, "site"> {
      const id = emailSubscriberIdFromUid(uid);
      if (id) {
        const token = dryRun ? DRY_RUN_TOKEN : createEmailSubscriberToken(id);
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

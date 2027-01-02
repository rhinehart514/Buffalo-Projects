import "server-only";

import type { Auth } from "firebase-admin/auth";
import type { Firestore } from "firebase-admin/firestore";

import type { EventReads } from "./eventTypes";

import { limitedTo, type ActorGrant } from "@/projectRecord/core";
import { scoutOpenFor } from "@/scout/gate";
import { readScoutNews } from "@/scout/store";
import { isAgentAlertsEnabled } from "@/week/config";
import { readNews } from "@/week/newsReader";

/** What one key's agent may be told, with every gate as it stands now. */
export const eventReadsFor = (
  db: Firestore,
  auth: Auth,
  grant: ActorGrant,
): EventReads => ({
  mayRead: grant.scopes === "person" || grant.scopes.includes("read"),
  // The week is its person's own: a key limited to some projects hears none of it.
  week: isAgentAlertsEnabled() && limitedTo(grant) === null,
  scout: scoutOpenFor(grant.principalId),
  readNews: (query) => readNews(db, auth, grant.principalId, query, new Date()),
  readScout: (query) => readScoutNews(db, grant, query, new Date()),
});

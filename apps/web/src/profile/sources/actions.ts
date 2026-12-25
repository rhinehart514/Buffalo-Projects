"use server";

import {
  recordIdSchema,
  sourceConnectSchema,
  type SourceConnectInput,
  type SourceConnector,
} from "@buffalo/schema";
import { cookies } from "next/headers";
import { z } from "zod";

import { verifyBuilderSubject } from "@/builders/requestAuth";
import { oauthCookieOptions } from "@/lib/http/oauthConnection";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import {
  connectKeySource,
  readSourcesOf,
  type SourceRow,
} from "@/projectRecord/connectors/connect";
import {
  COMING_SOON,
  KEY_CONNECTORS,
  signInOffers,
} from "@/projectRecord/connectors/index";
import { canSeal } from "@/projectRecord/connectors/seal";
import {
  SQUARE_COOKIE,
  startSquare,
} from "@/projectRecord/connectors/squareSignIn";
import { RecordRuleBroken } from "@/projectRecord/core";
import { detachSource, personGrant } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/*
 * Sources, for the signed-in person only, decided on the server from their
 * own ID token. A key goes in here once and never comes back out: every
 * answer carries at most its last four characters.
 */

export type SourcesResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: string };

export interface ConnectorOffer {
  readonly connector: SourceConnector;
  readonly name: string;
  readonly fills: readonly string[];
  readonly howTo: string;
  readonly needsSite: boolean;
  /** Connected by signing in at the service, with no key to paste. */
  readonly signsIn: boolean;
}

export interface YourSources {
  readonly projects: readonly {
    id: string;
    name: string;
    owner: boolean;
  }[];
  readonly sources: readonly SourceRow[];
  readonly offers: readonly ConnectorOffer[];
  readonly comingSoon: readonly { name: string; fills: readonly string[] }[];
  /** False until the server has its key to seal with: Connect then says so. */
  readonly canStoreKeys: boolean;
}

const tokenSchema = z.string().min(20).max(8192);

async function asPerson<T>(
  token: string,
  what: string,
  work: (uid: string) => Promise<T>,
): Promise<SourcesResult<T>> {
  const parsed = tokenSchema.safeParse(token);
  const subject = parsed.success
    ? await verifyBuilderSubject(
        new Request(`${PUBLIC_SITE_URL}/sources`, {
          headers: { Authorization: `Bearer ${parsed.data}` },
        }),
        { requireBuilder: true },
      )
    : null;
  if (!subject) {
    return { ok: false, error: "Sign in again to see your sources." };
  }
  try {
    return { ok: true, value: await work(subject.uid) };
  } catch (error) {
    if (error instanceof RecordRuleBroken) {
      return { ok: false, error: error.message };
    }
    if (error instanceof z.ZodError) {
      return { ok: false, error: "Check the key and try again." };
    }
    logger.error(
      `[sources] ${what} failed`,
      error instanceof Error ? error.name : "UnknownError",
    );
    return { ok: false, error: `Couldn’t ${what}. Try again.` };
  }
}

export async function readYourSources(
  token: string,
): Promise<SourcesResult<YourSources>> {
  return asPerson(token, "read your sources", async (uid) => ({
    ...(await readSourcesOf(adminDb, uid)),
    offers: [
      ...Object.values(KEY_CONNECTORS).map((def) => ({
        connector: def.connector,
        name: def.name,
        fills: def.fills,
        howTo: def.howTo,
        needsSite: def.needsSite,
        signsIn: false,
      })),
      ...signInOffers().map((def) => ({
        connector: def.connector,
        name: def.name,
        fills: def.fills,
        howTo: def.howTo,
        needsSite: false,
        signsIn: true,
      })),
    ],
    comingSoon: COMING_SOON.map((c) => ({ name: c.name, fills: c.fills })),
    canStoreKeys: canSeal(),
  }));
}

export async function connectYourSource(
  token: string,
  projectId: string,
  input: SourceConnectInput,
): Promise<SourcesResult<{ label: string; last4: string }>> {
  return asPerson(token, "connect it", async (uid) => {
    const { source, connection } = await connectKeySource(
      adminDb,
      personGrant(uid),
      recordIdSchema.parse(projectId),
      sourceConnectSchema.parse(input),
      new Date(),
    );
    return { label: source.label, last4: connection.last4 };
  });
}

/** Square's own sign-in page for this project; the way back is in a cookie. */
export async function signInAtSquare(
  token: string,
  projectId: string,
): Promise<SourcesResult<{ url: string }>> {
  return asPerson(token, "open Square", async (uid) => {
    const { url, cookie } = await startSquare(
      adminDb,
      uid,
      recordIdSchema.parse(projectId),
      new Date(),
    );
    (await cookies()).set(SQUARE_COOKIE, cookie, oauthCookieOptions());
    return { url };
  });
}

/** Remove a source from its project; a key brought for it is deleted with it. */
export async function removeYourSource(
  token: string,
  projectId: string,
  sourceId: string,
): Promise<SourcesResult<true>> {
  return asPerson(token, "remove it", async (uid) => {
    await detachSource(
      adminDb,
      personGrant(uid),
      recordIdSchema.parse(projectId),
      recordIdSchema.parse(sourceId),
      new Date(),
    );
    return true as const;
  });
}

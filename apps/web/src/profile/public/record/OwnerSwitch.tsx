"use client";

import { useEffect, useState, type ReactNode } from "react";
import { z } from "zod";

import { OwnerRecord, type OwnerApi } from "./OwnerRecord";
import styles from "./Record.module.css";
import { recordFactsSchema, type RecordFacts } from "./recordView";

import { getIdToken } from "@/lib/http/getIdToken";
import { useProfileOwner, type SubscribeToOwnerAuth } from "@/profile/owner";

import "@/tokens/profileInstrument.css";

const ownerPageResponse = z.object({
  owner: z.boolean(),
  facts: recordFactsSchema.optional(),
});

function handleFromPath(): string {
  const match = window.location.pathname.match(/^\/b\/([^/]+)\/?$/u);
  return match?.[1] ? decodeURIComponent(match[1]) : "";
}

type OwnerState =
  | { readonly kind: "visitor" }
  | { readonly kind: "opening" }
  | { readonly kind: "owner"; readonly facts: RecordFacts };

/**
 * Who is reading /b/[handle]. Everyone gets `children` (the visitor's page,
 * or the 404 while the page is closed to them). When the signed-in reader's
 * own handle matches, the server is asked for their page; only its answer
 * turns on owner mode, and it answers only for the caller's own record and
 * only inside the profiles beta.
 */
export function OwnerSwitch({
  handle,
  extras,
  children,
  subscribeToAuth,
  readToken = getIdToken,
  api,
}: {
  /** The page's handle; read from the address when the server could not say. */
  handle?: string;
  /** Server-drawn parts beside the page (skills, credits, nights). */
  extras?: ReactNode;
  children: ReactNode;
  subscribeToAuth?: SubscribeToOwnerAuth;
  readToken?: () => Promise<string | null>;
  api?: OwnerApi;
}) {
  const [pageHandle] = useState(
    () => handle ?? (typeof window === "undefined" ? "" : handleFromPath()),
  );
  const maybeOwner = useProfileOwner(pageHandle, subscribeToAuth) !== null;
  const [state, setState] = useState<OwnerState>({ kind: "visitor" });

  useEffect(() => {
    if (!maybeOwner || !pageHandle) {
      setState({ kind: "visitor" });
      return undefined;
    }
    let live = true;
    setState({ kind: "opening" });
    void (async () => {
      try {
        const token = await readToken();
        if (!token) {
          throw new Error("signed out");
        }
        const response = await fetch(
          `/api/builder/me/page?handle=${encodeURIComponent(pageHandle)}`,
          { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" },
        );
        const parsed = response.ok
          ? ownerPageResponse.safeParse(await response.json())
          : null;
        if (!live) {
          return;
        }
        setState(
          parsed?.success && parsed.data.owner && parsed.data.facts
            ? { kind: "owner", facts: parsed.data.facts }
            : { kind: "visitor" },
        );
      } catch {
        if (live) {
          setState({ kind: "visitor" });
        }
      }
    })();
    return () => {
      live = false;
    };
  }, [maybeOwner, pageHandle, readToken]);

  if (state.kind === "owner") {
    return (
      <OwnerRecord
        initial={state.facts}
        extras={extras}
        {...(api ? { api } : {})}
      />
    );
  }
  if (state.kind === "opening") {
    return (
      <div className={styles["page"]} data-instrument="" aria-busy="true">
        <p className={styles["quiet"]} role="status">
          Opening your page…
        </p>
      </div>
    );
  }
  return <>{children}</>;
}

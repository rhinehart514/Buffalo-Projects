"use client";

import { useCallback, useEffect, useState } from "react";
import { z } from "zod";

import { linkViewSchema, type LinkMove, type LinkView } from "../contracts";

import { LinkSheet } from "./LinkSheet";

import { FormPage } from "@/components/patterns/FormPage";

const refusalSchema = z.object({ error: z.string() });

type Load =
  | { status: "loading" }
  | { status: "gone"; message: string }
  | { status: "ready"; view: LinkView };

const NEVER_ISSUED =
  "This link has expired or was never issued. Ask whoever sent it for a new one.";

async function call(token: string, init?: RequestInit): Promise<LinkView> {
  const response = await fetch(`/api/exchanges/${encodeURIComponent(token)}`, {
    cache: "no-store",
    ...init,
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const refused = refusalSchema.safeParse(body);
    throw new Error(refused.success ? refused.data.error : "");
  }
  return linkViewSchema.parse(body);
}

/** /x/:token: loads the exchange a link opens and sends the reader's move. */
export function LinkScreen({ token }: { token: string }) {
  const [load, setLoad] = useState<Load>({ status: "loading" });

  useEffect(() => {
    let live = true;
    call(token).then(
      (view) => live && setLoad({ status: "ready", view }),
      (problem) =>
        live &&
        setLoad({
          status: "gone",
          message:
            problem instanceof Error && problem.message
              ? problem.message
              : NEVER_ISSUED,
        }),
    );
    return () => {
      live = false;
    };
  }, [token]);

  const onMove = useCallback(
    async (move: LinkMove) => {
      const view = await call(token, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(move),
      });
      setLoad({ status: "ready", view });
    },
    [token],
  );

  if (load.status === "ready") {
    return <LinkSheet view={load.view} onMove={onMove} />;
  }
  return (
    <FormPage width="narrow">
      {load.status === "loading" ? (
        <p aria-busy="true">Opening…</p>
      ) : (
        <p role="alert">{load.message}</p>
      )}
    </FormPage>
  );
}

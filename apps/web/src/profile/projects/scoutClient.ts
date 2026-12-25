"use client";

import type { ScoutLookInput, ScoutMove, ScoutView } from "@/scout/contracts";
import {
  ClientRequestError,
  clientRequest,
} from "@/services/http/clientRequest";
import { useAuthStore } from "@/stores/authStore";
import { useOwnerRead, writeOwner } from "@/stores/ownerReads";

/*
 * What fits a project, in the browser. While it is off for this person the
 * route answers 404, which reads as null: nothing on screen.
 */

const json = (method: string, body: ScoutLookInput | ScoutMove) => ({
  method,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

/** What fits, and the moves that change it. Each throws what went wrong. */
export function useScout(projectId: string) {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const key = `scout:${projectId}`;
  const path = `/api/projects/${encodeURIComponent(projectId)}/scout`;
  const { value, error, again } = useOwnerRead<ScoutView | null>(uid, key, () =>
    clientRequest<ScoutView>(path, { cache: "no-store" }).catch(
      (failed: Error) => {
        if (failed instanceof ClientRequestError && failed.status === 404) {
          return null;
        }
        throw failed;
      },
    ),
  );
  /** Every move answers with the whole view as it now stands. */
  const run = async (init: RequestInit) => {
    const view = await clientRequest<ScoutView>(
      path,
      init,
      "That didn’t save. Try again.",
    );
    if (uid) {
      writeOwner(uid, key, view);
    }
  };
  return {
    view: value ?? null,
    failed: Boolean(error) && value === undefined,
    again,
    look: (look: ScoutLookInput) => run(json("PUT", look)),
    move: (move: ScoutMove) => run(json("POST", move)),
    stop: () => run({ method: "DELETE" }),
  };
}

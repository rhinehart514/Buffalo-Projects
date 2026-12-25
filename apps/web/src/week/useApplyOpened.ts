"use client";

import { useEffect } from "react";

import { authenticatedFetch } from "@/services/http/clientFetch";
import { useAuthStore } from "@/stores/authStore";

/** The attribute an apply link carries: the posting's id. */
export const APPLY_JOB_ATTRIBUTE = "data-apply-job";

/**
 * Signed in, opening a job's apply link puts it on Saved, to ask once
 * whether they applied. Listens on the document, so every apply link that
 * carries `data-apply-job` counts, server-rendered or not. Signed out it does
 * nothing: no one is followed, and the /go/ count stays anonymous.
 */
export function useApplyOpened(): void {
  const signedIn = useAuthStore((state) => Boolean(state.user));
  useEffect(() => {
    if (!signedIn) {
      return;
    }
    const opened = (event: MouseEvent) => {
      if (event.type === "auxclick" && event.button !== 1) {
        return;
      }
      const link =
        event.target instanceof Element
          ? event.target.closest(`a[${APPLY_JOB_ATTRIBUTE}]`)
          : null;
      const jobId = link?.getAttribute(APPLY_JOB_ATTRIBUTE);
      if (!jobId) {
        return;
      }
      void authenticatedFetch("/api/week", {
        method: "PUT",
        keepalive: true,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "opened", jobId }),
      }).catch(() => null);
    };
    document.addEventListener("click", opened, true);
    document.addEventListener("auxclick", opened, true);
    return () => {
      document.removeEventListener("click", opened, true);
      document.removeEventListener("auxclick", opened, true);
    };
  }, [signedIn]);
}

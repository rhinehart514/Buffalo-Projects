"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { z } from "zod";

import { clientRequest } from "@/lib/http/clientRequest";
import { ownPageDestination } from "@/profile/legacyAppPaths";
import { LoadingScreen } from "@/profile/LoadingScreen";
import { Standby } from "@/profile/Standby";
import { useAuthStore } from "@/stores/authStore";

const ownBuilder = z.object({
  builder: z.object({ handle: z.string().min(1) }).nullish(),
});

/** Sends the signed-in builder to their own page; signed out, to sign in. */
export function OwnPageRedirect({ project }: { project: string | null }) {
  const router = useRouter();
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const initialized = useAuthStore((state) => state.initialized);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!initialized) {
      return undefined;
    }
    const here = `/app${project ? `?project=${encodeURIComponent(project)}` : ""}`;
    if (!uid) {
      router.replace(ownPageDestination({ handle: null, project, here }));
      return undefined;
    }
    let live = true;
    setFailed(false);
    void clientRequest<unknown>("/api/builder", { cache: "no-store" })
      .then((body) => {
        const handle = ownBuilder.parse(body).builder?.handle ?? null;
        if (!handle) {
          throw new Error("No page yet");
        }
        if (live) {
          router.replace(ownPageDestination({ handle, project, here }));
        }
      })
      .catch(() => {
        if (live) {
          setFailed(true);
        }
      });
    return () => {
      live = false;
    };
  }, [initialized, uid, project, router, attempt]);

  return failed ? (
    <LoadingScreen>
      <Standby
        status="error"
        what="your page"
        detail="It didn’t open."
        onRetry={() => setAttempt((count) => count + 1)}
      />
    </LoadingScreen>
  ) : (
    <LoadingScreen what="your page" />
  );
}

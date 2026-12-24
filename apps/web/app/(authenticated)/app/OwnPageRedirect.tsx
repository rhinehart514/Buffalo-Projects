"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { z } from "zod";

import { ownPageDestination } from "@/profile/legacyAppPaths";
import { LoadingScreen } from "@/profile/LoadingScreen";
import { Standby } from "@/profile/Standby";
import { clientRequest } from "@/services/http/clientRequest";
import { useAuthStore } from "@/stores/authStore";

const ownBuilder = z.object({
  builder: z.object({ handle: z.string().min(1) }).nullish(),
});

/** Opens one of the signed-in builder's projects; signed out, sign in first. */
export function OwnPageRedirect({
  project,
  add = null,
}: {
  project: string | null;
  add?: string | null;
}) {
  const router = useRouter();
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const initialized = useAuthStore((state) => state.initialized);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!initialized) {
      return undefined;
    }
    const query = project
      ? `?project=${encodeURIComponent(project)}`
      : add
        ? `?add=${encodeURIComponent(add)}`
        : "";
    const here = `/app${query}`;
    if (!uid) {
      router.replace(ownPageDestination({ handle: null, project, here, add }));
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
          router.replace(ownPageDestination({ handle, project, here, add }));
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
  }, [initialized, uid, project, add, router, attempt]);

  return failed ? (
    <LoadingScreen>
      <Standby
        status="error"
        what="your project"
        detail="It didn’t open."
        onRetry={() => setAttempt((count) => count + 1)}
      />
    </LoadingScreen>
  ) : (
    <LoadingScreen what="your project" />
  );
}

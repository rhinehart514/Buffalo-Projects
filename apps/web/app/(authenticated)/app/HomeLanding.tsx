"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { PROJECTS_PATH, WEEK_PATH } from "@/components/public/publicNavigation";
import { LoadingScreen } from "@/profile/LoadingScreen";
import { useShellYours } from "@/profile/shellYoursStore";

/** How long the landing waits on the project count before it opens Projects. */
const WAIT_MS = 4000;

/**
 * Where /app lands with nowhere else to go: Projects once you have one,
 * Your week before that, so someone who came for jobs and events never opens
 * on "Start your first project". The layout has already signed them in.
 */
export function HomeLanding() {
  const router = useRouter();
  const yours = useShellYours();
  const count = yours?.projects.length ?? null;

  useEffect(() => {
    if (count !== null) {
      router.replace(count === 0 ? WEEK_PATH : PROJECTS_PATH);
      return undefined;
    }
    // A read that never answers still opens somewhere.
    const fallback = setTimeout(() => router.replace(PROJECTS_PATH), WAIT_MS);
    return () => clearTimeout(fallback);
  }, [count, router]);

  return <LoadingScreen what="your work" />;
}

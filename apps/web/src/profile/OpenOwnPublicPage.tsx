"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import styles from "./Instrument.module.css";

import { clientRequest } from "@/lib/http/clientRequest";
import { useAuthStore } from "@/stores/authStore";

/**
 * Opens the signed-in person's public page at /b/<handle>. Without a handle
 * (or if the read fails) there is no page yet, so Settings opens instead.
 */
export function OpenOwnPublicPage() {
  const router = useRouter();
  const known = useAuthStore((state) => state.builderHandle);
  useEffect(() => {
    const go = (handle: string | null | undefined) =>
      router.replace(
        handle ? `/b/${encodeURIComponent(handle)}` : "/app/settings#account",
      );
    if (known) {
      go(known);
      return undefined;
    }
    const controller = new AbortController();
    clientRequest<{ builder: { handle?: string | null } | null }>(
      "/api/builder",
      { cache: "no-store", signal: controller.signal },
    )
      .then((data) => go(data.builder?.handle))
      .catch(() => {
        if (!controller.signal.aborted) {
          go(null);
        }
      });
    return () => controller.abort();
  }, [known, router]);
  return (
    <p role="status" className={styles["mono"]}>
      Opening your public page…
    </p>
  );
}

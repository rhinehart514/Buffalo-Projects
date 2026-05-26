"use client";

import { useEffect } from "react";

import { logger } from "@/utils/logger";

/**
 * PWA service worker is currently disabled.
 *
 * The previous SW shipped a CacheFirst strategy for /_next/static chunks
 * which left stale chunk IDs cached across deploys, breaking navigation
 * for any returning visitor. Until we have a deploy-aware cache key
 * (sourced from the build, not hand-edited), this component only
 * cleans up: any registered SW from the old version is unregistered
 * and its caches are dropped on next page load.
 *
 * Re-enabling the PWA needs:
 *  - CACHE_VERSION sourced from the build ID, not the file
 *  - NetworkFirst (not CacheFirst) for hashed /_next/static chunks
 *  - explicit user-facing reload flow when a new SW takes control
 */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    void navigator.serviceWorker
      .getRegistrations()
      .then((registrations) =>
        Promise.all(
          registrations.map((registration) => registration.unregister()),
        ),
      )
      .then(() => {
        if ("caches" in window) {
          return window.caches
            .keys()
            .then((keys) =>
              Promise.all(keys.map((key) => window.caches.delete(key))),
            );
        }
        return undefined;
      })
      .catch((error: unknown) => {
        logger.warn("[PWA] Service worker cleanup failed:", error);
      });
  }, []);

  return null;
}

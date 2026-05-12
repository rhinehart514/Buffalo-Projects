"use client";

import { useEffect } from "react";

import {
  cleanupStorageIfNeeded,
  requestPersistentStorage,
} from "@/lib/offlineDb";
import { initSyncManager } from "@/lib/syncManager";
import { logger } from "@/utils/logger";

/**
 * Registers the service worker and initializes PWA infrastructure.
 * This component should be rendered once at the app root.
 */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    if (process.env.NODE_ENV !== "production") {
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
          logger.warn("[PWA] Dev service worker cleanup failed:", error);
        });
      return;
    }

    // Register service worker
    const registerSW = async () => {
      try {
        const registration = await navigator.serviceWorker.register(
          "/service-worker.js",
          {
            scope: "/",
          },
        );

        // Check for updates on page load without surfacing localhost/browser
        // service-worker cache quirks as unhandled console errors.
        void registration.update().catch((error: unknown) => {
          logger.warn("[PWA] Service worker update check failed:", error);
        });

        // Handle updates
        registration.addEventListener("updatefound", () => {
          const newWorker = registration.installing;
          if (!newWorker) {
            return;
          }

          newWorker.addEventListener("statechange", () => {
            if (
              newWorker.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              // New version available - could show a toast here
            }
          });
        });
      } catch (error) {
        logger.error("[PWA] Service worker registration failed:", error);
      }
    };

    // Initialize PWA infrastructure
    const initPWA = async () => {
      await registerSW();
      await initSyncManager();
      await cleanupStorageIfNeeded();

      // Request persistent storage (prevents Safari from evicting IndexedDB)
      await requestPersistentStorage();
    };

    void initPWA();
  }, []);

  // This component renders nothing
  return null;
}

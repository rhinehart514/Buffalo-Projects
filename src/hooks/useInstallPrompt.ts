"use client";

import { useState, useEffect, useCallback } from "react";

import { logger } from "@/utils/logger";

/**
 * BeforeInstallPromptEvent - browser event for PWA install prompt.
 */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISSED_KEY = "buffalo-install-dismissed";
const DISMISSED_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

/**
 * Hook for managing PWA install prompt.
 *
 * Usage:
 * ```tsx
 * const { canPrompt, isInstalled, prompt } = useInstallPrompt();
 *
 * if (canPrompt) {
 *   return <button onClick={prompt}>Install App</button>;
 * }
 * ```
 */
export function useInstallPrompt() {
  const [promptEvent, setPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    // Check if already installed (standalone mode)
    if (typeof window !== "undefined") {
      const isStandalone = window.matchMedia(
        "(display-mode: standalone)",
      ).matches;
      // Also check iOS standalone
      const isIOSStandalone =
        "standalone" in window.navigator &&
        (window.navigator as Navigator & { standalone: boolean }).standalone;

      if (isStandalone || isIOSStandalone) {
        setIsInstalled(true);
        return;
      }

      // Check if recently dismissed
      const dismissedAt = localStorage.getItem(DISMISSED_KEY);
      if (dismissedAt) {
        const dismissedTime = parseInt(dismissedAt, 10);
        if (Date.now() - dismissedTime < DISMISSED_DURATION_MS) {
          setIsDismissed(true);
        } else {
          localStorage.removeItem(DISMISSED_KEY);
        }
      }
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setPromptEvent(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  /**
   * Trigger the install prompt.
   */
  const prompt = useCallback(async () => {
    if (!promptEvent) {
      return;
    }

    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;

      if (outcome === "accepted") {
        setIsInstalled(true);
      } else {
        // User dismissed - don't show again for 30 days
        localStorage.setItem(DISMISSED_KEY, Date.now().toString());
        setIsDismissed(true);
      }

      setPromptEvent(null);
    } catch (error) {
      logger.error("[useInstallPrompt] Prompt failed:", error);
    }
  }, [promptEvent]);

  /**
   * Dismiss the install prompt without showing browser UI.
   */
  const dismiss = useCallback(() => {
    localStorage.setItem(DISMISSED_KEY, Date.now().toString());
    setIsDismissed(true);
    setPromptEvent(null);
  }, []);

  return {
    /** Whether the install prompt can be shown */
    canPrompt: !!promptEvent && !isDismissed && !isInstalled,
    /** Whether the app is already installed */
    isInstalled,
    /** Whether the user has dismissed the prompt recently */
    isDismissed,
    /** Trigger the install prompt */
    prompt,
    /** Dismiss the prompt without installing */
    dismiss,
  };
}

/**
 * Check if running on iOS (which doesn't support beforeinstallprompt).
 */
export function useIsIOS() {
  const [isIOS, setIsIOS] = useState(false);
  const [isInStandalone, setIsInStandalone] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const standalone =
        "standalone" in window.navigator &&
        (window.navigator as Navigator & { standalone: boolean }).standalone;

      setIsIOS(iOS);
      if (standalone) {
        setIsInStandalone(true);
      }
    }
  }, []);

  return {
    isIOS,
    isInStandalone,
    shouldShowIOSPrompt: isIOS && !isInStandalone,
  };
}

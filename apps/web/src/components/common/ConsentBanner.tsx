"use client";

import { useEffect, useState } from "react";

import styles from "./ConsentBanner.module.css";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { getAnalyticsConfig } from "@/services/analyticsConfig";
import { ANALYTICS_CONSENT_CHANGED_EVENT } from "@/services/analyticsConsent";
import AnalyticsService from "@/services/analyticsService";

const analyticsEnabled = getAnalyticsConfig().enabled;

/**
 * Server-rendered so first-time visitors see it in the first paint instead of
 * after hydration. ANALYTICS_CONSENT_STORED_SCRIPT hides it before paint once
 * a choice is stored; the effect then removes it.
 */
export default function ConsentBanner({ className }: { className?: string }) {
  const [visible, setVisible] = useState(true);
  const [consentState, setConsentState] = useState<
    "granted" | "denied" | "unset"
  >("unset");

  useEffect(() => {
    if (!analyticsEnabled) {
      return;
    }

    function syncChoice() {
      const currentConsent = AnalyticsService.getConsentState();
      setConsentState(currentConsent);
      setVisible(currentConsent === "unset");
    }
    syncChoice();
    window.addEventListener(ANALYTICS_CONSENT_CHANGED_EVENT, syncChoice);
    return () =>
      window.removeEventListener(ANALYTICS_CONSENT_CHANGED_EVENT, syncChoice);
  }, []);

  if (!analyticsEnabled || !visible) {
    return null;
  }

  const accept = () => {
    AnalyticsService.setConsent(true);
    setConsentState("granted");
    setVisible(false);
  };

  const decline = () => {
    AnalyticsService.setConsent(false);
    setConsentState("denied");
    setVisible(false);
  };

  // Both answers carry the same weight; the choice is the visitor's.
  return (
    <div
      className={cn(styles["card"], className)}
      role="region"
      aria-label="Analytics consent banner"
    >
      <p className={styles["ask"]}>
        <strong>Allow analytics cookies?</strong>
        <span>Either answer is kept on this device.</span>
      </p>
      <div className={styles["choices"]}>
        <Button
          size="sm"
          variant="secondary"
          onClick={decline}
          aria-pressed={consentState === "denied"}
        >
          Decline
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={accept}
          aria-pressed={consentState === "granted"}
        >
          Accept
        </Button>
      </div>
    </div>
  );
}

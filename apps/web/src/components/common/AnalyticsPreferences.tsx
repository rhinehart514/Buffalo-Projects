"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import {
  ANALYTICS_CONSENT_CHANGED_EVENT,
  type AnalyticsConsentState,
} from "@/services/analyticsConsent";
import { analyticsPrivacySignal } from "@/services/analyticsPolicy";
import AnalyticsService from "@/services/analyticsService";

/** A visitor can withdraw a previous choice from the public privacy page. */
export function AnalyticsPreferences() {
  const [choice, setChoice] = useState<AnalyticsConsentState>("unset");
  const [privacySignal, setPrivacySignal] = useState(false);
  useEffect(() => {
    const sync = () => setChoice(AnalyticsService.getConsentState());
    sync();
    setPrivacySignal(analyticsPrivacySignal());
    window.addEventListener(ANALYTICS_CONSENT_CHANGED_EVENT, sync);
    return () =>
      window.removeEventListener(ANALYTICS_CONSENT_CHANGED_EVENT, sync);
  }, []);

  return (
    <section aria-labelledby="analytics-preferences-heading" className="mt-8">
      <h2 id="analytics-preferences-heading" className="text-lg font-semibold">
        Your analytics choice
      </h2>
      <p role="status" className="mt-3 text-sm text-foreground-secondary">
        {privacySignal
          ? "Your browser privacy signal keeps analytics off."
          : choice === "granted"
            ? "Analytics cookies are allowed on this device."
            : "Analytics cookies are off on this device."}
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button
          variant="outline"
          onClick={() => AnalyticsService.setConsent(false)}
          aria-pressed={choice === "denied"}
        >
          Turn analytics off
        </Button>
        <Button
          onClick={() => AnalyticsService.setConsent(true)}
          disabled={privacySignal}
          aria-pressed={choice === "granted" && !privacySignal}
        >
          Allow analytics
        </Button>
      </div>
    </section>
  );
}

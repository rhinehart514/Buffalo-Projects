"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { cn } from "@/lib/utils";
import { ANALYTICS_CONSENT_CHANGED_EVENT } from "@/services/analyticsConsent";
import AnalyticsService from "@/services/analyticsService";

const analyticsEnabled =
  process.env.NEXT_PUBLIC_ENABLE_ANALYTICS === "true" ||
  process.env.NEXT_PUBLIC_ENABLE_ANALYTICS === "1" ||
  process.env["VITE_ENABLE_ANALYTICS"] === "true" ||
  process.env["VITE_ENABLE_ANALYTICS"] === "1";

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

  return (
    <Card
      className={cn(
        // A compact bottom bar on phones: one line and two buttons, so it
        // doesn't cover the page. The explanation joins it from sm up.
        "fixed inset-x-2 bottom-2 z-[60] mx-auto flex max-w-3xl flex-row items-center justify-between gap-3 sm:inset-x-4 sm:bottom-4 sm:gap-4 [html[data-analytics-consent]_&]:hidden",
        className,
      )}
      variant="raised"
      radius="lg"
      padding="sm"
      role="region"
      aria-label="Analytics consent banner"
    >
      <CardHeader className="mb-0 min-w-0 max-w-2xl gap-2">
        <CardTitle as="p" className="text-[14px] sm:text-base">
          Allow analytics cookies?
        </CardTitle>
        <CardDescription className="hidden sm:block">
          We use privacy-conscious analytics to understand which public guides,
          jobs, events, and cohort information people find useful. Declining
          keeps analytics off on this device.
        </CardDescription>
      </CardHeader>
      <CardFooter className="mt-0 shrink-0 flex-row items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={decline}
          aria-pressed={consentState === "denied"}
        >
          Decline
        </Button>
        <Button
          size="sm"
          onClick={accept}
          aria-pressed={consentState === "granted"}
        >
          Accept
        </Button>
      </CardFooter>
    </Card>
  );
}

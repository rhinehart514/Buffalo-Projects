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

    const currentConsent = AnalyticsService.getConsentState();
    setConsentState(currentConsent);
    setVisible(currentConsent === "unset");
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
        "fixed inset-x-4 bottom-4 z-[60] mx-auto flex max-w-3xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between [html[data-analytics-consent]_&]:hidden",
        className,
      )}
      variant="raised"
      radius="lg"
      padding="lg"
      role="region"
      aria-label="Analytics consent banner"
    >
      <CardHeader className="mb-0 max-w-2xl gap-2">
        <CardTitle as="h2">Allow analytics cookies?</CardTitle>
        <CardDescription>
          We use privacy-conscious analytics to understand which public guides,
          jobs, events, and cohort information people find useful. Declining
          keeps analytics off on this device.
        </CardDescription>
      </CardHeader>
      <CardFooter className="mt-0 flex-col items-stretch gap-2 sm:flex-row sm:items-center">
        <Button
          variant="outline"
          onClick={decline}
          aria-pressed={consentState === "denied"}
        >
          Decline
        </Button>
        <Button onClick={accept} aria-pressed={consentState === "granted"}>
          Accept
        </Button>
      </CardFooter>
    </Card>
  );
}

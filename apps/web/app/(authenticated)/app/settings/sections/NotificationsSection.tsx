"use client";

import { SectionCard, ToggleRow } from "../components/SettingsAtoms";

export interface NotificationsSectionProps {
  vouchReceived: boolean;
  pageViewed: boolean;
  weeklyDigest: boolean;
  marketing: boolean;
  onNotifChange: (
    key: "vouchReceived" | "pageViewed" | "weeklyDigest" | "marketing",
    next: boolean,
  ) => void;
}

export function NotificationsSection({
  vouchReceived,
  pageViewed,
  weeklyDigest,
  marketing,
  onNotifChange,
}: NotificationsSectionProps) {
  return (
    <SectionCard id="notifications" title="Notifications">
      <ToggleRow
        label="Vouch received"
        description="When someone vouches for your work."
        checked={vouchReceived}
        onChange={(v) => onNotifChange("vouchReceived", v)}
      />
      <ToggleRow
        label="Work viewed"
        description="When someone opens your work."
        checked={pageViewed}
        onChange={(v) => onNotifChange("pageViewed", v)}
      />
      <ToggleRow
        label="Weekly digest email"
        description="Sent every Sunday with your weekly summary."
        checked={weeklyDigest}
        onChange={(v) => onNotifChange("weeklyDigest", v)}
      />
      <ToggleRow
        label="Marketing emails"
        description="Occasional product updates."
        checked={marketing}
        onChange={(v) => onNotifChange("marketing", v)}
      />
    </SectionCard>
  );
}

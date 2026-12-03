"use client";

import chrome from "@/profile/chrome/Chrome.module.css";

export const SETTINGS_SECTIONS = [
  { id: "account", label: "Account" },
  { id: "alerts", label: "Alerts" },
  { id: "vouches", label: "Vouches" },
  { id: "sources", label: "Connections" },
  { id: "danger", label: "Delete account" },
] as const;
export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]["id"];
export function SettingsNavigation({
  active,
  onSelect,
  vouches = false,
}: {
  active: SettingsSectionId;
  onSelect: (id: SettingsSectionId) => void;
  /** Vouches are frozen: the tab shows only to someone who has one to manage. */
  vouches?: boolean;
}) {
  return (
    <nav className={chrome["tabs"]} aria-label="Settings sections">
      {SETTINGS_SECTIONS.filter(
        (section) => vouches || section.id !== "vouches",
      ).map((section) => (
        <button
          key={section.id}
          type="button"
          onClick={() => onSelect(section.id)}
          aria-pressed={active === section.id}
          className={chrome["tab"]}
        >
          {section.label}
        </button>
      ))}
    </nav>
  );
}

"use client";

import chrome from "@/profile/chrome/Chrome.module.css";

export const SETTINGS_SECTIONS = [
  { id: "account", label: "Account" },
  { id: "alerts", label: "Alerts" },
  { id: "vouches", label: "What others said" },
  { id: "sources", label: "Connections" },
  { id: "danger", label: "Delete account" },
] as const;
export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]["id"];
export function SettingsNavigation({
  active,
  onSelect,
}: {
  active: SettingsSectionId;
  onSelect: (id: SettingsSectionId) => void;
}) {
  return (
    <nav className={chrome["tabs"]} aria-label="Settings sections">
      {SETTINGS_SECTIONS.map((section) => (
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

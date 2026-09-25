"use client";

import styles from "./SettingsNavigation.module.css";

export const SETTINGS_SECTIONS = [
  { id: "account", label: "Account" },
  { id: "alerts", label: "Alerts" },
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
    <nav className={styles["navigation"]} aria-label="Settings sections">
      {SETTINGS_SECTIONS.map((section) => (
        <button
          key={section.id}
          type="button"
          onClick={() => onSelect(section.id)}
          aria-current={active === section.id ? "page" : undefined}
        >
          {section.label}
        </button>
      ))}
    </nav>
  );
}

"use client";

import { Surface } from "@/components/ui-next";

export const SETTINGS_SECTIONS = [
  { id: "account", label: "Account" },
  { id: "sources", label: "Sources" },
  { id: "profile", label: "Identity" },
  { id: "privacy", label: "Privacy" },
  { id: "discovery", label: "Discovery" },
  { id: "notifications", label: "Notifications" },
  { id: "danger", label: "Danger zone" },
] as const;

export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]["id"];

interface SidenavProps {
  active: SettingsSectionId;
  onSelect: (id: SettingsSectionId) => void;
}

export function SettingsSidenav({ active, onSelect }: SidenavProps) {
  return (
    <Surface
      as="nav"
      aria-label="Settings sections"
      variant="panel"
      radius="lg"
      padding="md"
      className="sticky top-8 w-[220px] shrink-0 self-start"
    >
      <ul className="space-y-0.5">
        {SETTINGS_SECTIONS.map((s) => {
          const isActive = s.id === active;
          const isDanger = s.id === "danger";
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => onSelect(s.id)}
                aria-current={isActive ? "true" : undefined}
                className={`flex w-full items-center rounded-panel px-3 py-3 text-left text-[14px] transition-colors font-[family-name:var(--font-geist)] ${
                  isActive
                    ? `bg-glass-fill-elevated font-semibold ring-1 ring-inset ${
                        isDanger
                          ? "text-destructive ring-destructive/30"
                          : "text-foreground ring-primary/25"
                      }`
                    : `font-medium hover:bg-glass-fill-elevated ${
                        isDanger
                          ? "text-destructive/80 hover:text-destructive"
                          : "text-foreground-secondary hover:text-foreground"
                      }`
                }`}
              >
                {s.label}
              </button>
            </li>
          );
        })}
      </ul>
    </Surface>
  );
}

"use client";

import { Button, Surface } from "@/components/ui-next";
import { cn } from "@/lib/utils";

export const SETTINGS_SECTIONS = [
  { id: "account", label: "Account" },
  { id: "sources", label: "Connections" },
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
      <ul className="flex flex-col gap-0.5">
        {SETTINGS_SECTIONS.map((s) => {
          const isActive = s.id === active;
          const isDanger = s.id === "danger";
          return (
            <li key={s.id}>
              <Button
                type="button"
                variant="ghost"
                onClick={() => onSelect(s.id)}
                aria-current={isActive ? "true" : undefined}
                className={cn(
                  "h-auto w-full justify-start rounded-panel px-3 py-3 text-left text-[14px] font-[family-name:var(--font-geist)]",
                  isActive
                    ? [
                        "bg-muted font-semibold ring-1 ring-inset",
                        isDanger
                          ? "text-destructive ring-destructive/30"
                          : "text-foreground ring-ring/25",
                      ]
                    : [
                        "font-medium hover:bg-muted",
                        isDanger
                          ? "text-destructive/80 hover:text-destructive"
                          : "text-foreground-secondary hover:text-foreground",
                      ],
                )}
              >
                {s.label}
              </Button>
            </li>
          );
        })}
      </ul>
    </Surface>
  );
}

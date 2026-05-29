"use client";

import { Button, Surface } from "@/components/ui-next";
import { cn } from "@/lib/utils";

export const SETTINGS_SECTIONS = [
  { id: "account", label: "Account" },
  { id: "profile", label: "Identity" },
  { id: "sources", label: "Connections" },
  { id: "privacy", label: "Visibility" },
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
      className="sticky top-4 z-20 -mx-1 overflow-x-auto lg:top-8 lg:mx-0 lg:w-[220px] lg:shrink-0 lg:self-start lg:overflow-visible"
    >
      <ul className="flex gap-1 lg:flex-col lg:gap-0.5">
        {SETTINGS_SECTIONS.map((s) => {
          const isActive = s.id === active;
          const isDanger = s.id === "danger";
          return (
            <li key={s.id} className="shrink-0 lg:shrink">
              <Button
                type="button"
                variant="ghost"
                onClick={() => onSelect(s.id)}
                aria-current={isActive ? "true" : undefined}
                className={cn(
                  "h-auto w-auto justify-start rounded-panel px-3 py-3 text-left text-[14px] font-[family-name:var(--font-geist)] lg:w-full",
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

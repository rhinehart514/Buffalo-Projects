"use client";

import { Button } from "@/components/ui/Button";
import { Surface } from "@/components/ui/Surface";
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
                  "relative h-auto w-auto justify-start rounded-panel px-3 py-3 text-left text-[14px] font-[family-name:var(--font-geist)] transition-[background-color,border-color,color] duration-150 lg:w-full",
                  "focus-visible:ring-2 focus-visible:ring-success/35 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                  isActive
                    ? [
                        "bg-muted font-semibold",
                        // Neutral-ink active text; blue is rationed to a thin
                        // left indicator bar, matching the rebuilt sibling
                        // sidebar-dock.tsx (never a full blue label/ring).
                        isDanger
                          ? "text-destructive ring-1 ring-inset ring-destructive/30"
                          : "text-foreground before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-success",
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

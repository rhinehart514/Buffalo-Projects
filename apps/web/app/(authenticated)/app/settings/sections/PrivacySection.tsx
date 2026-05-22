"use client";

import { LockKeyhole } from "lucide-react";

import {
  SectionCard,
  SettingsRow,
  ToggleRow,
} from "../components/SettingsAtoms";

import { Badge, ChoiceCard } from "@/components/ui-next";

export type Visibility = "private" | "link" | "public";
export type VouchPolicy = "anyone" | "approved";

export interface PrivacySectionProps {
  visibility: Visibility;
  showInDirectory: boolean;
  logVisible: boolean;
  vouchPolicy: VouchPolicy;
  onVisibilityChange: (next: Visibility) => void;
  onPrivacyToggle: (key: "directory" | "log", next: boolean) => void;
  onVouchPolicyChange: (next: VouchPolicy) => void;
}

const VISIBILITY_OPTIONS = [
  {
    value: "private" as const,
    label: "Private (only you)",
    description: "Your work is hidden from all visitors.",
  },
  {
    value: "link" as const,
    label: "Link-only (anyone with the link)",
    description: "Anyone with your direct URL can view it. Not indexed.",
  },
  {
    value: "public" as const,
    label: "Public (discoverable)",
    description:
      "Your work can be opened, indexed by agents, and surfaced in Buffalo Projects discovery.",
  },
];

const VOUCH_POLICY_OPTIONS = [
  {
    value: "anyone" as const,
    label: "Open vouches",
    description: "People with a vouch link can submit witnessed evidence.",
  },
  {
    value: "approved" as const,
    label: "Approved vouches only",
    description:
      "Vouch collection is closed unless you explicitly request one.",
  },
];

export function PrivacySection({
  visibility,
  showInDirectory,
  logVisible,
  vouchPolicy,
  onVisibilityChange,
  onPrivacyToggle,
  onVouchPolicyChange,
}: PrivacySectionProps) {
  return (
    <SectionCard id="privacy" title="Privacy">
      <div
        role="radiogroup"
        aria-label="Work visibility"
        className="flex flex-col gap-2"
      >
        {VISIBILITY_OPTIONS.map((opt) => {
          const isOn = visibility === opt.value;
          return (
            <ChoiceCard
              key={opt.value}
              role="radio"
              aria-checked={isOn}
              selected={isOn}
              title={opt.label}
              description={opt.description}
              onClick={() => onVisibilityChange(opt.value)}
            />
          );
        })}
      </div>

      <ToggleRow
        label="Allow public discovery"
        description="Let Buffalo surface your public projects in examples and discovery. Private and link-only pages stay hidden."
        checked={showInDirectory}
        onChange={(v) => onPrivacyToggle("directory", v)}
      />
      <ToggleRow
        label="Work log visibility"
        description="Show approved project updates on your public page."
        checked={logVisible}
        onChange={(v) => onPrivacyToggle("log", v)}
      />

      <SettingsRow>
        <div className="flex items-start gap-3">
          <LockKeyhole
            size={16}
            strokeWidth={1.5}
            className="mt-1 text-foreground-secondary"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-medium text-foreground">
              Access boundaries
            </p>
            <div className="mt-2 grid grid-cols-1 gap-2 text-[12px] text-foreground-secondary md:grid-cols-3">
              <Badge
                variant="secondary"
                appearance="light"
                size="lg"
                className="h-auto justify-start whitespace-normal px-3 py-2 leading-snug"
              >
                Owner: edit everything
              </Badge>
              <Badge
                variant="secondary"
                appearance="light"
                size="lg"
                className="h-auto justify-start whitespace-normal px-3 py-2 leading-snug"
              >
                Collaborators: project-scoped
              </Badge>
              <Badge
                variant="secondary"
                appearance="light"
                size="lg"
                className="h-auto justify-start whitespace-normal px-3 py-2 leading-snug"
              >
                Public: view published projects
              </Badge>
            </div>
          </div>
        </div>
      </SettingsRow>

      <div
        role="radiogroup"
        aria-label="Vouch policy"
        className="flex flex-col gap-2"
      >
        <p className="text-[13px] font-medium text-foreground-secondary">
          Vouch policy
        </p>
        {VOUCH_POLICY_OPTIONS.map((opt) => {
          const isOn = vouchPolicy === opt.value;
          return (
            <ChoiceCard
              key={opt.value}
              role="radio"
              aria-checked={isOn}
              selected={isOn}
              title={opt.label}
              description={opt.description}
              onClick={() => onVouchPolicyChange(opt.value)}
            />
          );
        })}
      </div>
    </SectionCard>
  );
}

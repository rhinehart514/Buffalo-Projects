"use client";

import { LockKeyhole } from "lucide-react";

import {
  SectionCard,
  SettingsRow,
  ToggleRow,
} from "../components/SettingsAtoms";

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
    description: "Your page is hidden from all visitors.",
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
      "Your published project page can be opened, indexed, and surfaced in Buffalo examples and discovery.",
  },
];

const VOUCH_POLICY_OPTIONS = [
  {
    value: "anyone" as const,
    label: "Open vouches",
    description:
      "People with a vouch link can submit witnessed evidence.",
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
        aria-label="Project page visibility"
        className="space-y-2"
      >
        {VISIBILITY_OPTIONS.map((opt) => {
          const isOn = visibility === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={isOn}
              onClick={() => onVisibilityChange(opt.value)}
              className={`flex w-full items-start gap-3 rounded-panel border px-4 py-3 text-left transition-colors ${
                isOn
                  ? "border-primary/40 bg-primary-subtle"
                  : "border-divider bg-background hover:border-glass-border-hover hover:bg-surface-elevated"
              }`}
            >
              <span
                className={`mt-1 inline-block h-3 w-3 shrink-0 rounded-full border ${
                  isOn
                    ? "border-primary bg-primary"
                    : "border-foreground-secondary"
                }`}
              />
              <span className="min-w-0">
                <span className="block text-[14px] font-semibold text-foreground">
                  {opt.label}
                </span>
                <span className="mt-0.5 block text-[13px] text-foreground-secondary">
                  {opt.description}
                </span>
              </span>
            </button>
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
              <span className="rounded-control border border-divider bg-surface-elevated px-3 py-2">
                Owner: edit everything
              </span>
              <span className="rounded-control border border-divider bg-surface-elevated px-3 py-2">
                Collaborators: project-scoped
              </span>
              <span className="rounded-control border border-divider bg-surface-elevated px-3 py-2">
                Public: view published projects
              </span>
            </div>
          </div>
        </div>
      </SettingsRow>

      <div
        role="radiogroup"
        aria-label="Vouch policy"
        className="space-y-2"
      >
        <p className="text-[13px] font-medium text-foreground-secondary">
          Vouch policy
        </p>
        {VOUCH_POLICY_OPTIONS.map((opt) => {
          const isOn = vouchPolicy === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={isOn}
              onClick={() => onVouchPolicyChange(opt.value)}
              className={`flex w-full items-start gap-3 rounded-panel border px-4 py-3 text-left transition-colors ${
                isOn
                  ? "border-primary/40 bg-primary-subtle"
                  : "border-divider bg-background hover:border-glass-border-hover hover:bg-surface-elevated"
              }`}
            >
              <span
                className={`mt-1 inline-block h-3 w-3 shrink-0 rounded-full border ${
                  isOn
                    ? "border-primary bg-primary"
                    : "border-foreground-secondary"
                }`}
              />
              <span className="min-w-0">
                <span className="block text-[14px] font-semibold text-foreground">
                  {opt.label}
                </span>
                <span className="mt-0.5 block text-[13px] text-foreground-secondary">
                  {opt.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </SectionCard>
  );
}

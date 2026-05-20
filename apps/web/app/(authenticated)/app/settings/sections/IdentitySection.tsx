"use client";

import type { Dispatch, SetStateAction } from "react";

import { AvatarUpload } from "../AvatarUpload";
import {
  GlassInput,
  SectionCard,
  SettingsRow,
} from "../components/SettingsAtoms";

import { Button } from "@/components/ui-next";

export type IdentityTrack = "builder" | "impact";

export interface IdentitySectionProps {
  userId: string;
  name: string;
  setName: Dispatch<SetStateAction<string>>;
  oneLiner: string;
  setOneLiner: Dispatch<SetStateAction<string>>;
  track: IdentityTrack;
  setTrack: Dispatch<SetStateAction<IdentityTrack>>;
  skills: string[];
  setSkills: Dispatch<SetStateAction<string[]>>;
  skillDraft: string;
  setSkillDraft: Dispatch<SetStateAction<string>>;
  avatarUrl: string;
  setAvatarUrl: Dispatch<SetStateAction<string>>;
  savingProfile: boolean;
  onSaveProfile: () => void;
}

const TRACK_OPTIONS = [
  { value: "builder" as const, label: "Builder" },
  { value: "impact" as const, label: "Impact Builder" },
];

export function IdentitySection({
  userId,
  name,
  setName,
  oneLiner,
  setOneLiner,
  track,
  setTrack,
  skills,
  setSkills,
  skillDraft,
  setSkillDraft,
  avatarUrl,
  setAvatarUrl,
  savingProfile,
  onSaveProfile,
}: IdentitySectionProps) {
  return (
    <SectionCard id="profile" title="Identity">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="space-y-1.5">
          <label
            htmlFor="settings-name"
            className="text-[13px] font-medium text-foreground-secondary"
          >
            Name
          </label>
          <GlassInput
            id="settings-name"
            value={name}
            onChange={setName}
            placeholder="Your name"
          />
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor="settings-oneliner"
            className="text-[13px] font-medium text-foreground-secondary"
          >
            One-liner
          </label>
          <GlassInput
            id="settings-oneliner"
            value={oneLiner}
            onChange={setOneLiner}
            placeholder="What you build, in one line."
          />
        </div>
      </div>

      {/* Track */}
      <div className="space-y-2">
        <p className="text-[13px] font-medium text-foreground-secondary">
          Track
        </p>
        <div
          role="radiogroup"
          aria-label="Track"
          className="grid grid-cols-1 gap-2 md:grid-cols-2"
        >
          {TRACK_OPTIONS.map((opt) => {
            const isOn = track === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={isOn}
                onClick={() => setTrack(opt.value)}
                className={`flex items-center justify-between rounded-panel border px-4 py-3 text-left text-[14px] transition-colors ${
                  isOn
                    ? "border-primary/40 bg-primary-subtle text-foreground"
                    : "border-divider bg-background text-foreground-secondary hover:border-glass-border-hover hover:bg-surface-elevated hover:text-foreground"
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`inline-block h-3 w-3 rounded-full border ${
                    isOn
                      ? "border-primary bg-primary"
                      : "border-foreground-secondary"
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Skills */}
      <div className="space-y-2">
        <p className="text-[13px] font-medium text-foreground-secondary">
          Skills
        </p>
        <SettingsRow className="flex flex-wrap items-center gap-2 p-3">
          {skills.map((s) => (
            <span
              key={s}
              className="inline-flex items-center gap-1 rounded-full border border-divider bg-surface-elevated px-2.5 py-1 text-[12px] font-medium text-foreground"
            >
              {s}
              <button
                type="button"
                onClick={() => setSkills((arr) => arr.filter((t) => t !== s))}
                className="text-foreground-secondary hover:text-foreground"
                aria-label={`Remove ${s}`}
              >
                ×
              </button>
            </span>
          ))}
          <input
            value={skillDraft}
            onChange={(e) => setSkillDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                const v = skillDraft.trim().replace(/,$/, "");
                if (v && !skills.includes(v)) {
                  setSkills((arr) => [...arr, v]);
                }
                setSkillDraft("");
              }
            }}
            placeholder="Add a skill, press Enter"
            className="min-w-[160px] flex-1 bg-transparent text-[13px] text-foreground placeholder:text-foreground-secondary outline-none"
          />
        </SettingsRow>
      </div>

      {/* Avatar Upload */}
      <div className="space-y-2">
        <p className="text-[13px] font-medium text-foreground-secondary">
          Avatar
        </p>
        <AvatarUpload
          userId={userId}
          currentAvatarUrl={avatarUrl}
          onUploadComplete={(url) => setAvatarUrl(url)}
        />
      </div>

      <div className="flex justify-end pt-1">
        <Button
          type="button"
          disabled={savingProfile}
          onClick={onSaveProfile}
          variant="secondary"
          size="lg"
        >
          {savingProfile ? "Saving..." : "Save identity"}
        </Button>
      </div>
    </SectionCard>
  );
}

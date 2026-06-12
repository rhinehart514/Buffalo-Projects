"use client";

import type { Dispatch, SetStateAction } from "react";

import { AvatarUpload } from "../AvatarUpload";
import {
  SectionCard,
  SettingsInput,
  SettingsRow,
} from "../components/SettingsAtoms";

import {
  Badge,
  BadgeButton,
  Button,
  ChoiceCard,
  Input,
  Select,
} from "@/components/ui-next";

type IdentityTrack = "builder" | "impact";
type EvidenceTrack = "code" | "product" | "content" | "service" | "impact";

interface IdentitySectionProps {
  userId: string;
  name: string;
  setName: Dispatch<SetStateAction<string>>;
  oneLiner: string;
  setOneLiner: Dispatch<SetStateAction<string>>;
  track: IdentityTrack;
  setTrack: Dispatch<SetStateAction<IdentityTrack>>;
  evidenceTrack: EvidenceTrack;
  setEvidenceTrack: Dispatch<SetStateAction<EvidenceTrack>>;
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

const EVIDENCE_TRACK_OPTIONS: { value: EvidenceTrack; label: string }[] = [
  { value: "code", label: "Code / software" },
  { value: "product", label: "Product / design" },
  { value: "content", label: "Content / writing" },
  { value: "service", label: "Service / operations" },
  { value: "impact", label: "Civic / impact" },
];

export function IdentitySection({
  userId,
  name,
  setName,
  oneLiner,
  setOneLiner,
  track,
  setTrack,
  evidenceTrack,
  setEvidenceTrack,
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
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="settings-name"
            className="text-[13px] font-medium text-foreground-secondary"
          >
            Name
          </label>
          <SettingsInput
            id="settings-name"
            value={name}
            onChange={setName}
            placeholder="Your name"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="settings-oneliner"
            className="text-[13px] font-medium text-foreground-secondary"
          >
            One-liner
          </label>
          <SettingsInput
            id="settings-oneliner"
            value={oneLiner}
            onChange={setOneLiner}
            placeholder="What you build, in one line."
          />
        </div>
      </div>

      {/* Track */}
      <div className="flex flex-col gap-2">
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
              <ChoiceCard
                key={opt.value}
                role="radio"
                aria-checked={isOn}
                selected={isOn}
                title={opt.label}
                indicatorPosition="end"
                onClick={() => setTrack(opt.value)}
              />
            );
          })}
        </div>
      </div>

      {/* Evidence track */}
      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-medium text-foreground-secondary">
          What kind of work do you ship?
        </p>
        <Select
          value={evidenceTrack}
          onChange={(e) => setEvidenceTrack(e.target.value as EvidenceTrack)}
          className="text-[13px]"
        >
          {EVIDENCE_TRACK_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Select>
        <p className="text-[12px] text-foreground-secondary">
          Sets the correct label on your public page for non-code builders.
        </p>
      </div>

      {/* Skills */}
      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-medium text-foreground-secondary">
          Skills
        </p>
        <SettingsRow className="flex flex-wrap items-center gap-2 p-3">
          {skills.map((s) => (
            <Badge
              key={s}
              variant="secondary"
              appearance="light"
              size="lg"
              shape="circle"
            >
              {s}
              <BadgeButton
                type="button"
                onClick={() => setSkills((arr) => arr.filter((t) => t !== s))}
                aria-label={`Remove ${s}`}
              >
                ×
              </BadgeButton>
            </Badge>
          ))}
          <div className="min-w-[190px] flex-1">
            <Input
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
              className="h-8 border-transparent bg-transparent px-2 py-0 text-[13px] hover:border-border focus:border-border-hover"
            />
          </div>
        </SettingsRow>
      </div>

      {/* Avatar Upload */}
      <div className="flex flex-col gap-2">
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

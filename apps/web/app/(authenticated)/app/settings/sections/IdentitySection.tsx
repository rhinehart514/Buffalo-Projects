"use client";

import type { Dispatch, SetStateAction } from "react";

import { AvatarUpload } from "../AvatarUpload";
import {
  SectionCard,
  SettingsInput,
  SettingsRow,
} from "../components/SettingsAtoms";

import { Button } from "@/components/ui/Button";
import { TagChip } from "@/components/ui/Chip";
import { Input } from "@/components/ui/Input";

interface IdentitySectionProps {
  userId: string;
  name: string;
  setName: Dispatch<SetStateAction<string>>;
  oneLiner: string;
  setOneLiner: Dispatch<SetStateAction<string>>;
  skills: string[];
  setSkills: Dispatch<SetStateAction<string[]>>;
  skillDraft: string;
  setSkillDraft: Dispatch<SetStateAction<string>>;
  avatarUrl: string;
  setAvatarUrl: Dispatch<SetStateAction<string>>;
  savingProfile: boolean;
  onSaveProfile: () => void;
}

export function IdentitySection({
  userId,
  name,
  setName,
  oneLiner,
  setOneLiner,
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

      {/* Skills */}
      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-medium text-foreground-secondary">
          Skills
        </p>
        <SettingsRow className="flex flex-wrap items-center gap-2 p-3">
          {skills.map((s) => (
            <TagChip
              key={s}
              tag={s}
              size="sm"
              onRemove={() => setSkills((arr) => arr.filter((t) => t !== s))}
            />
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

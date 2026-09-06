"use client";

import Link from "next/link";
import { useState, type Dispatch, type SetStateAction } from "react";

import { AvatarUpload } from "../AvatarUpload";
import {
  SectionCard,
  SettingsInput,
  SettingsRow,
  ToggleRow,
} from "../components/SettingsAtoms";

import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { RemovableTag } from "@/components/ui/Chip";
import { RadioChoiceCard, RadioChoiceGroup } from "@/components/ui/ChoiceCard";
import { Input } from "@/components/ui/Input";
import {
  AnimatedCopyIcon,
  ExternalLink,
  LockKeyhole,
  RotateCcw,
} from "@/icons";

export type ProfileVisibility = "private" | "link" | "public";
export type ProfileVouchPolicy = "anyone" | "approved";

interface ProfileSectionProps {
  userId: string;
  handle: string;
  setHandle: Dispatch<SetStateAction<string>>;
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
  savedProfileHref: string | null;
  shareToken: string | null;
  visibility: ProfileVisibility;
  logVisible: boolean;
  vouchPolicy: ProfileVouchPolicy;
  savingProfile: boolean;
  onSaveProfile: () => void;
  onVisibilityChange: (next: ProfileVisibility) => void;
  onRotateShareLink: () => void;
  onLogVisibilityChange: (next: boolean) => void;
  onVouchPolicyChange: (next: ProfileVouchPolicy) => void;
}

const VISIBILITY_OPTIONS = [
  {
    value: "private" as const,
    label: "Private",
    description: "Only you can open your Profile.",
  },
  {
    value: "link" as const,
    label: "Anyone with the link",
    description: "Your Profile stays out of public indexes.",
  },
  {
    value: "public" as const,
    label: "Public",
    description:
      "Your profile can be opened directly and indexed by search engines.",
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
    description: "Vouches stay closed unless you explicitly request one.",
  },
];

const VISIBILITY_LABELS: Record<ProfileVisibility, string> = {
  private: "Private",
  link: "Link-only",
  public: "Public",
};

export function ProfileSection({
  userId,
  handle,
  setHandle,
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
  savedProfileHref,
  shareToken,
  visibility,
  logVisible,
  vouchPolicy,
  savingProfile,
  onSaveProfile,
  onVisibilityChange,
  onRotateShareLink,
  onLogVisibilityChange,
  onVouchPolicyChange,
}: ProfileSectionProps) {
  const normalizedHandle = handle.trim();
  const [copied, setCopied] = useState(false);
  const shareHref =
    visibility === "public"
      ? savedProfileHref
      : visibility === "link" && savedProfileHref && shareToken
        ? `${savedProfileHref}?token=${encodeURIComponent(shareToken)}`
        : null;
  const previewHref =
    visibility === "private" && savedProfileHref
      ? "/app/profile-preview"
      : shareHref;

  const copyShareLink = async () => {
    if (!shareHref) {
      return;
    }
    try {
      await navigator.clipboard.writeText(
        new URL(shareHref, window.location.origin).toString(),
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <SectionCard id="profile" title="Profile">
      <p className="max-w-2xl text-sm leading-6 text-foreground-secondary">
        Your name, introduction, skills, and photo belong here. Add what you
        want people to know, then choose who can see your page.
      </p>

      <SettingsRow className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-sm font-medium text-foreground">
              {visibility === "private" ? "Private preview" : "Profile link"}
            </p>
            <span className="text-xs text-foreground-secondary">
              {VISIBILITY_LABELS[visibility]}
            </span>
          </div>
          <p className="mt-1 truncate text-sm text-foreground-secondary">
            {visibility === "private" && savedProfileHref
              ? "Visible only inside your authenticated account."
              : shareHref
                ? `buffaloprojects.com${shareHref}`
                : "Save a handle to create your page URL."}
          </p>
        </div>
        {previewHref ? (
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink
              render={<Link href={previewHref} />}
              variant="secondary"
              size="sm"
            >
              <ExternalLink size={14} aria-hidden />
              {visibility === "private"
                ? "Preview privately"
                : visibility === "link"
                  ? "Open share link"
                  : "Open public Profile"}
            </ButtonLink>
            {shareHref ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void copyShareLink()}
              >
                <AnimatedCopyIcon copied={copied} size={14} aria-hidden />
                {copied ? "Copied" : "Copy link"}
              </Button>
            ) : null}
          </div>
        ) : null}
      </SettingsRow>

      {visibility === "link" && shareHref ? (
        <div className="flex flex-col gap-3 border-l-2 border-border pl-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-5 text-foreground-secondary">
            Anyone with this exact tokenized link can open your Profile.
            Replacing it immediately invalidates the old link.
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="self-start sm:self-auto"
            onClick={onRotateShareLink}
          >
            <RotateCcw size={14} aria-hidden />
            Replace link
          </Button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="settings-name"
            className="text-sm font-medium text-foreground-secondary"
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
            htmlFor="settings-handle"
            className="text-sm font-medium text-foreground-secondary"
          >
            Handle
          </label>
          <SettingsInput
            id="settings-handle"
            value={handle}
            onChange={setHandle}
            placeholder="handle"
          />
          <p className="text-xs leading-5 text-foreground-secondary">
            {normalizedHandle.length >= 3
              ? `buffaloprojects.com/b/${normalizedHandle}`
              : "Use at least 3 characters."}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="settings-oneliner"
          className="text-sm font-medium text-foreground-secondary"
        >
          One-line introduction
        </label>
        <SettingsInput
          id="settings-oneliner"
          value={oneLiner}
          onChange={setOneLiner}
          placeholder="What you do or want to work on."
        />
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-foreground-secondary">Skills</p>
        <SettingsRow className="flex min-h-12 flex-wrap items-center gap-2 p-3">
          {skills.map((skill) => (
            <RemovableTag
              key={skill}
              size="sm"
              removeLabel={`Remove ${skill}`}
              onRemove={() =>
                setSkills((currentSkills) =>
                  currentSkills.filter((value) => value !== skill),
                )
              }
            >
              {skill}
            </RemovableTag>
          ))}
          <div className="min-w-48 flex-1">
            <Input
              aria-label="Add a skill"
              value={skillDraft}
              onChange={(event) => setSkillDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== ",") {
                  return;
                }
                event.preventDefault();
                const skill = skillDraft.trim().replace(/,$/, "");
                if (skill && !skills.includes(skill)) {
                  setSkills((currentSkills) => [...currentSkills, skill]);
                }
                setSkillDraft("");
              }}
              placeholder="Add a skill, press Enter"
              className="h-8 border-transparent bg-transparent px-2 py-0 text-sm hover:border-border focus:border-border-hover"
            />
          </div>
        </SettingsRow>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-foreground-secondary">Photo</p>
        <AvatarUpload
          userId={userId}
          currentAvatarUrl={avatarUrl}
          onUploadComplete={setAvatarUrl}
        />
      </div>

      <div className="flex justify-end pt-1">
        <Button
          type="button"
          disabled={savingProfile || normalizedHandle.length < 3}
          status={savingProfile ? "pending" : undefined}
          onClick={onSaveProfile}
          variant="secondary"
          size="lg"
        >
          {savingProfile ? "Saving..." : "Save profile"}
        </Button>
      </div>

      <div className="mt-3 border-t border-border pt-6">
        <h3 className="text-sm font-semibold text-foreground">
          Profile visibility
        </h3>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-foreground-secondary">
          This setting changes only your Profile. Private Projects and work
          entries stay private in every mode.
        </p>
      </div>

      <RadioChoiceGroup
        aria-label="Profile visibility"
        value={visibility}
        onValueChange={onVisibilityChange}
      >
        {VISIBILITY_OPTIONS.map((option) => (
          <RadioChoiceCard
            key={option.value}
            value={option.value}
            title={option.label}
            description={option.description}
          />
        ))}
      </RadioChoiceGroup>

      <details className="group mt-2 border-t border-border pt-4">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-foreground marker:content-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-success/35">
          <span>Work log and vouches</span>
          <span
            className="text-xs text-foreground-secondary group-open:hidden"
            aria-hidden
          >
            Show
          </span>
          <span
            className="hidden text-xs text-foreground-secondary group-open:inline"
            aria-hidden
          >
            Hide
          </span>
        </summary>
        <div className="mt-3 flex flex-col gap-3">
          <ToggleRow
            label="Work log visibility"
            description="Show approved Project updates on your Profile. Private entries are never included."
            checked={logVisible}
            onChange={onLogVisibilityChange}
          />

          <RadioChoiceGroup
            aria-label="Vouch policy"
            value={vouchPolicy}
            onValueChange={onVouchPolicyChange}
          >
            <p className="text-sm font-medium text-foreground-secondary">
              Vouch policy
            </p>
            {VOUCH_POLICY_OPTIONS.map((option) => (
              <RadioChoiceCard
                key={option.value}
                value={option.value}
                title={option.label}
                description={option.description}
              />
            ))}
          </RadioChoiceGroup>

          <SettingsRow>
            <div className="flex items-start gap-3">
              <LockKeyhole
                size={16}
                strokeWidth={1.5}
                className="mt-1 text-foreground-secondary"
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">
                  Access boundaries
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs text-foreground-secondary">
                  <Badge variant="secondary" appearance="light" size="lg">
                    You edit the Profile
                  </Badge>
                  <Badge variant="secondary" appearance="light" size="lg">
                    Project access stays Project-scoped
                  </Badge>
                  <Badge variant="secondary" appearance="light" size="lg">
                    Visitors see only published work
                  </Badge>
                </div>
              </div>
            </div>
          </SettingsRow>
        </div>
      </details>
    </SectionCard>
  );
}

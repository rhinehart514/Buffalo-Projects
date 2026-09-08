"use client";

import { m, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useState, type Dispatch, type SetStateAction } from "react";

import { AvatarUpload } from "../AvatarUpload";
import {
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
import { ANIMATIONS } from "@/lib/animations";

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
  savingPublication: boolean;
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
  savingPublication,
  onSaveProfile,
  onVisibilityChange,
  onRotateShareLink,
  onLogVisibilityChange,
  onVouchPolicyChange,
}: ProfileSectionProps) {
  const normalizedHandle = handle.trim();
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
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
    setCopyFailed(false);
    try {
      await navigator.clipboard.writeText(
        new URL(shareHref, window.location.origin).toString(),
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setCopyFailed(true);
    }
  };

  return (
    <section
      id="profile"
      aria-label="Edit and share your profile"
      className="space-y-12"
    >
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.8fr)] lg:gap-12">
        <div className="min-w-0 space-y-6">
          <div className="border-t border-border pt-6">
            <p className="mb-2 text-xs font-medium text-foreground-secondary">
              01 / Introduce yourself
            </p>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">
              Profile
            </h2>
            <p className="mt-2 max-w-lg text-sm leading-6 text-foreground-secondary">
              Give people a name, a face, and a sense of what you do.
            </p>
          </div>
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
              <p className="break-all text-xs leading-5 text-foreground-secondary">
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
            <p className="text-sm font-medium text-foreground-secondary">
              Skills
            </p>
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
              <div className="min-w-0 basis-48 flex-1">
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
            <p className="text-sm font-medium text-foreground-secondary">
              Photo
            </p>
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
        </div>
        <ProfileDraftPreview
          avatarUrl={avatarUrl}
          name={name}
          normalizedHandle={normalizedHandle}
          oneLiner={oneLiner}
          skills={skills}
        />
      </div>
      <div className="border-t border-border pt-8">
        <p className="mb-3 text-xs font-medium text-foreground-secondary">
          02 / Choose your audience
        </p>
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.8fr)] lg:gap-12">
          <div className="min-w-0 space-y-4">
            <div className="mb-2">
              <h2 className="text-2xl font-semibold tracking-tight text-foreground">
                Profile visibility
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-foreground-secondary">
                This setting changes only your Profile. Private Projects and
                work entries stay private in every mode.
              </p>
            </div>

            <RadioChoiceGroup
              aria-label="Profile visibility"
              disabled={savingPublication}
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
            {savingPublication ? (
              <p role="status" className="text-sm text-foreground-secondary">
                Saving your sharing choice…
              </p>
            ) : null}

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
          </div>
          <aside
            className="min-w-0 rounded-3xl border border-border p-6"
            aria-label="Profile preview and share link"
          >
            <p className="text-sm font-medium text-foreground">
              Open your saved page
            </p>
            <SettingsRow className="flex flex-col gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p className="text-sm font-medium text-foreground">
                    {visibility === "private"
                      ? "Private preview"
                      : "Profile link"}
                  </p>
                  <span className="text-xs text-foreground-secondary">
                    {VISIBILITY_LABELS[visibility]}
                  </span>
                </div>
                <p className="mt-1 break-all text-sm text-foreground-secondary">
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

            {copyFailed ? (
              <p
                role="status"
                className="mt-3 text-sm text-foreground-secondary"
              >
                Could not copy the link. Select the address above to copy it.
              </p>
            ) : null}
            {visibility === "link" && shareHref ? (
              <div className="mt-4 flex flex-col gap-3 border-l-2 border-border pl-4">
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
                  disabled={savingPublication}
                >
                  <RotateCcw size={14} aria-hidden />
                  Replace link
                </Button>
              </div>
            ) : null}
          </aside>
        </div>
      </div>
    </section>
  );
}

function ProfileDraftAvatar({ src, name }: { src: string; name: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials =
    `${parts[0]?.charAt(0) ?? ""}${parts.length > 1 ? (parts.at(-1)?.charAt(0) ?? "") : ""}`.toUpperCase() ||
    "?";
  return src && failedSrc !== src ? (
    <img
      src={src}
      alt=""
      width={64}
      height={64}
      onError={() => setFailedSrc(src)}
      className="size-16 shrink-0 rounded-full object-cover"
    />
  ) : (
    <span
      aria-hidden
      className="flex size-16 shrink-0 items-center justify-center rounded-full bg-background text-2xl font-medium text-foreground"
    >
      {initials}
    </span>
  );
}

function ProfileDraftPreview({
  avatarUrl,
  name,
  normalizedHandle,
  oneLiner,
  skills,
}: {
  avatarUrl: string;
  name: string;
  normalizedHandle: string;
  oneLiner: string;
  skills: string[];
}) {
  const reduce = useReducedMotion() ?? false;
  return (
    <aside
      className="min-w-0 lg:sticky lg:top-24"
      aria-label="Draft introduction preview"
    >
      <div className="mb-3 flex items-center justify-between gap-3 text-xs text-foreground-secondary">
        <span>Introduction preview</span>
        <span>Draft · save to update</span>
      </div>
      <m.div
        layout={!reduce}
        transition={{
          duration: reduce ? 0 : 0.2,
          ease: ANIMATIONS.ease.out,
        }}
        className="overflow-hidden rounded-3xl border border-border bg-card p-6 sm:p-8"
      >
        <div className="flex min-h-16 items-center gap-4">
          <ProfileDraftAvatar src={avatarUrl} name={name} />
          <p className="min-w-0 break-all text-sm text-foreground-secondary">
            {normalizedHandle ? `@${normalizedHandle}` : "Your handle"}
          </p>
        </div>
        <h2 className="mt-8 break-words text-[clamp(2rem,3.5vw,3rem)] font-semibold leading-tight tracking-tight text-foreground">
          {name.trim() || "Your name"}
        </h2>
        <p className="mt-4 break-words text-sm leading-7 text-foreground-secondary">
          {oneLiner.trim() || "Your introduction will appear here."}
        </p>
        {skills.length > 0 ? (
          <div className="mt-6 flex flex-wrap gap-2">
            {skills.map((skill) => (
              <Badge
                key={skill}
                variant="secondary"
                appearance="light"
                className="max-w-full whitespace-normal break-words"
              >
                {skill}
              </Badge>
            ))}
          </div>
        ) : null}
        <div className="mt-8 border-t border-border pt-6">
          <p className="text-sm font-medium text-foreground">
            Your work belongs beside your introduction.
          </p>
          <p className="mt-2 text-sm leading-6 text-foreground-secondary">
            Choose which projects to publish from your workspace.
          </p>
          <ButtonLink
            render={<Link href="/app" />}
            variant="ghost"
            size="sm"
            className="mt-3 -ml-3"
          >
            Choose work <ExternalLink size={14} aria-hidden />
          </ButtonLink>
        </div>
      </m.div>
      <p className="mt-3 text-xs leading-5 text-foreground-secondary">
        This draft updates as you type. Preview your saved page below to see
        published work.
      </p>
    </aside>
  );
}

"use client";

/**
 * SectionEditorDrawer — drawer-based editing forms.
 *
 * Per PAGES.md §3.2: "right-drawer pattern (480px, glass-strong) for
 * /edit is the key differentiator". This is the form surface — every
 * editable section opens a tailored form here.
 */

import {
  IconBrandGithub,
  IconBrandLinkedin,
  IconBrandTwitter,
  IconWorld,
} from "@tabler/icons-react";
import { useEffect, useState, type ReactNode } from "react";

import { SideDrawer } from "./SideDrawer";

import type { Builder } from "@/types/accelerator";

export type EditTarget = "identity" | "social" | "project" | "metrics" | null;

interface Props {
  target: EditTarget;
  builder: Builder;
  draft: Partial<Builder>;
  onClose: () => void;
  updateField: (field: string, value: unknown) => void;
}

function eff<K extends keyof Builder>(
  builder: Builder,
  draft: Partial<Builder>,
  key: K,
): Builder[K] | undefined {
  if (key in draft) {
    return draft[key];
  }
  return builder[key];
}

const FIELD_LABEL =
  "block font-display text-[13px] font-medium text-foreground-secondary";

const FIELD_INPUT =
  "w-full rounded-xl border border-glass-border bg-glass-fill px-3 py-3 text-sm text-foreground placeholder:text-foreground-secondary/60 transition-colors focus:border-primary/40 focus:outline-none focus:ring-[3px] focus:ring-primary/[0.08]";

const FIELD_TEXTAREA = `${FIELD_INPUT} min-h-[80px] resize-none leading-relaxed`;

export function SectionEditorDrawer({
  target,
  builder,
  draft,
  onClose,
  updateField,
}: Props) {
  const open = target !== null;

  // Local form state — synced to draft on change so autosave fires
  const [name, setName] = useState("");
  const [oneLiner, setOneLiner] = useState("");
  const [bio, setBio] = useState("");
  const [projectUrl, setProjectUrl] = useState("");
  const [metricLabel, setMetricLabel] = useState("");
  const [metricValue, setMetricValue] = useState("");
  const [github, setGithub] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [website, setWebsite] = useState("");
  const [twitter, setTwitter] = useState("");

  // Hydrate when opened
  useEffect(() => {
    if (!open) {
      return;
    }
    setName((eff(builder, draft, "name") as string) ?? "");
    setOneLiner((eff(builder, draft, "oneLiner") as string) ?? "");
    setBio((eff(builder, draft, "bio") as string) ?? "");
    setProjectUrl((eff(builder, draft, "projectUrl") as string) ?? "");
    setMetricLabel((eff(builder, draft, "metricLabel") as string) ?? "");
    setMetricValue((eff(builder, draft, "metricValue") as string) ?? "");
    const links = eff(builder, draft, "socialLinks") ?? {};
    setGithub(links.github ?? "");
    setLinkedin(links.linkedin ?? "");
    setWebsite(links.website ?? "");
    setTwitter(links.twitter ?? "");
  }, [open, builder, draft]);

  const title = (() => {
    switch (target) {
      case "identity":
        return "Edit identity";
      case "social":
        return "Edit social links";
      case "project":
        return "Edit live project";
      case "metrics":
        return "Edit impact metrics";
      default:
        return "";
    }
  })();

  function commitAll() {
    if (target === "identity") {
      updateField("name", name);
      updateField("oneLiner", oneLiner);
      updateField("bio", bio);
    } else if (target === "social") {
      updateField("socialLinks", {
        github: github || undefined,
        linkedin: linkedin || undefined,
        website: website || undefined,
        twitter: twitter || undefined,
      });
    } else if (target === "project") {
      updateField("projectUrl", projectUrl || undefined);
    } else if (target === "metrics") {
      updateField("metricLabel", metricLabel);
      updateField("metricValue", metricValue);
    }
    onClose();
  }

  return (
    <SideDrawer
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-foreground-secondary hover:text-foreground transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={commitAll}
            className="rounded-xl bg-foreground px-5 py-2.5 text-sm font-medium text-background transition-opacity hover:opacity-90"
            style={{ boxShadow: "0 4px 16px rgba(59,130,246,0.15)" }}
          >
            Save changes
          </button>
        </div>
      }
    >
      {target === "identity" && (
        <div className="space-y-5">
          <div className="space-y-2">
            <label className={FIELD_LABEL} htmlFor="drawer-name">
              Name
            </label>
            <input
              id="drawer-name"
              className={FIELD_INPUT}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              placeholder="Your name"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className={FIELD_LABEL} htmlFor="drawer-oneliner">
                One-liner
              </label>
              <span className="text-[11px] text-foreground-secondary">
                {oneLiner.length}/100
              </span>
            </div>
            <input
              id="drawer-oneliner"
              className={FIELD_INPUT}
              value={oneLiner}
              onChange={(e) => setOneLiner(e.target.value.slice(0, 100))}
              maxLength={100}
              placeholder="What you do, in one line"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className={FIELD_LABEL} htmlFor="drawer-bio">
                Bio
              </label>
              <span className="text-[11px] text-foreground-secondary">
                {bio.length}/280
              </span>
            </div>
            <textarea
              id="drawer-bio"
              className={FIELD_TEXTAREA}
              value={bio}
              onChange={(e) => setBio(e.target.value.slice(0, 280))}
              maxLength={280}
              rows={4}
              placeholder="Tell visitors about yourself and what you're building."
            />
          </div>
        </div>
      )}

      {target === "social" && (
        <div className="space-y-4">
          <SocialField
            id="github"
            label="GitHub"
            icon={<IconBrandGithub size={16} />}
            value={github}
            onChange={setGithub}
            placeholder="https://github.com/you"
          />
          <SocialField
            id="linkedin"
            label="LinkedIn"
            icon={<IconBrandLinkedin size={16} />}
            value={linkedin}
            onChange={setLinkedin}
            placeholder="https://linkedin.com/in/you"
          />
          <SocialField
            id="website"
            label="Website"
            icon={<IconWorld size={16} />}
            value={website}
            onChange={setWebsite}
            placeholder="https://yoursite.com"
          />
          <SocialField
            id="twitter"
            label="Twitter / X"
            icon={<IconBrandTwitter size={16} />}
            value={twitter}
            onChange={setTwitter}
            placeholder="https://twitter.com/you"
          />
        </div>
      )}

      {target === "project" && (
        <div className="space-y-5">
          <div className="space-y-2">
            <label className={FIELD_LABEL} htmlFor="drawer-project-url">
              Project URL
            </label>
            <input
              id="drawer-project-url"
              className={FIELD_INPUT}
              value={projectUrl}
              onChange={(e) => setProjectUrl(e.target.value)}
              placeholder="https://yourproject.com"
              type="url"
            />
            <p className="text-[12px] text-foreground-secondary">
              Embedded as a 16:9 preview at the top of your page.
            </p>
          </div>
        </div>
      )}

      {target === "metrics" && (
        <div className="space-y-5">
          <div className="space-y-2">
            <label className={FIELD_LABEL} htmlFor="drawer-metric-value">
              Value
            </label>
            <input
              id="drawer-metric-value"
              className={FIELD_INPUT}
              value={metricValue}
              onChange={(e) => setMetricValue(e.target.value)}
              maxLength={50}
              placeholder="42"
            />
          </div>

          <div className="space-y-2">
            <label className={FIELD_LABEL} htmlFor="drawer-metric-label">
              Label
            </label>
            <input
              id="drawer-metric-label"
              className={FIELD_INPUT}
              value={metricLabel}
              onChange={(e) => setMetricLabel(e.target.value)}
              maxLength={100}
              placeholder="users served"
            />
          </div>
        </div>
      )}
    </SideDrawer>
  );
}

function SocialField({
  id,
  label,
  icon,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  icon: ReactNode;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <div className="space-y-2">
      <label
        className={`${FIELD_LABEL} flex items-center gap-2`}
        htmlFor={`drawer-social-${id}`}
      >
        <span className="text-foreground-secondary">{icon}</span>
        {label}
      </label>
      <input
        id={`drawer-social-${id}`}
        className={FIELD_INPUT}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        type="url"
      />
    </div>
  );
}

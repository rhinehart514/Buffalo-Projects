"use client";

/**
 * SectionEditorDrawer — drawer-based editing forms.
 *
 * /edit is the key differentiator". This is the form surface — every
 * editable section opens a tailored form here.
 */

import { Github, Globe, Linkedin, Twitter } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { SideDrawer } from "./SideDrawer";

import { Button, Input, Textarea } from "@/components/ui-next";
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
          <Button type="button" onClick={onClose} variant="ghost" size="md">
            Cancel
          </Button>
          <Button type="button" onClick={commitAll} size="md">
            Save changes
          </Button>
        </div>
      }
    >
      {target === "identity" && (
        <div className="flex flex-col gap-5">
          <Input
            id="drawer-name"
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            placeholder="Your name"
          />

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label
                id="drawer-oneliner-label"
                className={FIELD_LABEL}
                htmlFor="drawer-oneliner"
              >
                One-liner
              </label>
              <span className="text-[11px] text-foreground-secondary">
                {oneLiner.length}/100
              </span>
            </div>
            <Input
              id="drawer-oneliner"
              value={oneLiner}
              onChange={(e) => setOneLiner(e.target.value.slice(0, 100))}
              maxLength={100}
              placeholder="What you do, in one line"
              aria-labelledby="drawer-oneliner-label"
            />
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label
                id="drawer-bio-label"
                className={FIELD_LABEL}
                htmlFor="drawer-bio"
              >
                Bio
              </label>
              <span className="text-[11px] text-foreground-secondary">
                {bio.length}/280
              </span>
            </div>
            <Textarea
              id="drawer-bio"
              className="min-h-[80px] resize-none text-sm leading-relaxed"
              value={bio}
              onChange={(e) => setBio(e.target.value.slice(0, 280))}
              maxLength={280}
              rows={4}
              placeholder="Tell visitors about yourself and what you're building."
              aria-labelledby="drawer-bio-label"
            />
          </div>
        </div>
      )}

      {target === "social" && (
        <div className="flex flex-col gap-4">
          <SocialField
            id="github"
            label="GitHub"
            icon={<Github size={16} strokeWidth={1.5} />}
            value={github}
            onChange={setGithub}
            placeholder="https://github.com/you"
          />
          <SocialField
            id="linkedin"
            label="LinkedIn"
            icon={<Linkedin size={16} strokeWidth={1.5} />}
            value={linkedin}
            onChange={setLinkedin}
            placeholder="https://linkedin.com/in/you"
          />
          <SocialField
            id="website"
            label="Website"
            icon={<Globe size={16} strokeWidth={1.5} />}
            value={website}
            onChange={setWebsite}
            placeholder="https://yoursite.com"
          />
          <SocialField
            id="twitter"
            label="Twitter / X"
            icon={<Twitter size={16} strokeWidth={1.5} />}
            value={twitter}
            onChange={setTwitter}
            placeholder="https://twitter.com/you"
          />
        </div>
      )}

      {target === "project" && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Input
              id="drawer-project-url"
              label="Project URL"
              value={projectUrl}
              onChange={(e) => setProjectUrl(e.target.value)}
              placeholder="https://yourproject.com"
              type="url"
            />
            <p className="text-[12px] text-foreground-secondary">
              Embedded as a 16:9 preview at the top of your work.
            </p>
          </div>
        </div>
      )}

      {target === "metrics" && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Input
              id="drawer-metric-value"
              label="Value"
              value={metricValue}
              onChange={(e) => setMetricValue(e.target.value)}
              maxLength={50}
              placeholder="42"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Input
              id="drawer-metric-label"
              label="Label"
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
    <div className="flex flex-col gap-2">
      <Input
        id={`drawer-social-${id}`}
        label={label}
        leftIcon={<span className="text-foreground-secondary">{icon}</span>}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        type="url"
      />
    </div>
  );
}

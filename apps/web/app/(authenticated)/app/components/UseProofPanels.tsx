"use client";

import {
  ArrowUpRight,
  Copy,
  ExternalLink,
  Link2,
  Mail,
  Send,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Badge, Button, SendKit, Surface } from "@/components/ui-next";
import type { Builder, LaunchGoal, Project } from "@/types/accelerator";

export interface UseGoalOption {
  value: LaunchGoal;
  label: string;
  audience: string;
  description: string;
}

export interface UseGoalKit {
  goal: UseGoalOption;
  linkLabel: string;
  snippet: string;
  nextAction: string;
}

export interface WitnessRequestPreview {
  title: string;
  body: string;
  note: string;
  projectId?: string;
}

export function publicProjectPath(handle: string, project: Project) {
  const path = `/b/${handle}/${project.slug || project.id}`;
  if (project.privacy === "link" && project.shareToken) {
    return `${path}?token=${encodeURIComponent(project.shareToken)}`;
  }
  return path;
}

export function UseThisProofPanel({
  builder,
  publicUrl,
  strongestProject,
  strongestProjectUrl,
  projectLinkAvailable,
  goalOptions,
  selectedGoal,
  goalKit,
  witnessRequest,
  onGoalChange,
  vouchLoading,
  onCopyProofLink,
  onCopyProjectLink,
  onCopySendSnippet,
  onCopyVouchLink,
  mailtoHref,
}: {
  builder: Builder;
  publicUrl: string;
  strongestProject: Project | null;
  strongestProjectUrl: string | null;
  projectLinkAvailable: boolean;
  goalOptions: UseGoalOption[];
  selectedGoal: LaunchGoal;
  goalKit: UseGoalKit;
  witnessRequest: WitnessRequestPreview;
  onGoalChange: (goal: LaunchGoal) => void;
  vouchLoading: boolean;
  onCopyProofLink: () => void;
  onCopyProjectLink: () => void;
  onCopySendSnippet: () => void;
  onCopyVouchLink: () => void;
  mailtoHref: string;
}) {
  return (
    <Surface variant="raised" radius="xl" padding="xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Badge
            variant="info"
            size="sm"
            animated={false}
            className="rounded-full"
          >
            Primary project link
          </Badge>
          <h2 className="mt-3 text-[22px] font-semibold tracking-normal text-foreground">
            {builder.name ? `${builder.name}'s` : "Your"} project-backed profile
          </h2>
          <p className="mt-2 max-w-[620px] text-sm leading-6 text-foreground-secondary">
            Lead with this when someone needs the full context: identity,
            projects, evidence, vouches, and current ask.
          </p>
        </div>
        <Button type="button" leftIcon={<Copy />} onClick={onCopyProofLink}>
          Copy link
        </Button>
      </div>
      <Surface variant="solid" radius="md" padding="md" className="mt-5">
        <p className="truncate font-mono text-sm text-foreground-secondary">
          {publicUrl}
        </p>
      </Surface>

      <Surface variant="solid" radius="md" padding="none" className="mt-6 p-1">
        <div className="grid gap-1 sm:grid-cols-2 xl:grid-cols-4">
          {goalOptions.map((goal) => {
            const active = selectedGoal === goal.value;
            return (
              <button
                key={goal.value}
                type="button"
                aria-pressed={active}
                onClick={() => onGoalChange(goal.value)}
                className={`rounded-input px-3 py-2 text-left transition-colors ${
                  active
                    ? "bg-foreground text-background shadow-sm"
                    : "text-foreground-secondary hover:bg-glass-fill-elevated hover:text-foreground"
                }`}
              >
                <span className="block text-[12px] font-semibold">
                  {goal.label}
                </span>
                <span className="mt-0.5 block text-[11px] leading-4">
                  {goal.audience}
                </span>
              </button>
            );
          })}
        </div>
      </Surface>

      <SendKit
        className="mt-4"
        audience={goalKit.goal.audience}
        strongestLink={projectLinkAvailable ? strongestProjectUrl! : publicUrl}
        snippet={goalKit.snippet}
        privacyWarning={
          projectLinkAvailable
            ? undefined
            : "No project-specific public or link-only proof is ready yet. Use the profile link or publish one project before sending."
        }
        vouchAsk={witnessRequest.body}
        signalToWatch={goalKit.nextAction}
        primaryAction={
          <Button
            type="button"
            size="sm"
            leftIcon={<Copy />}
            onClick={onCopySendSnippet}
          >
            Copy snippet
          </Button>
        }
        secondaryAction={
          <Button asChild variant="secondary" size="sm" leftIcon={<Mail />}>
            <a href={mailtoHref}>Open email</a>
          </Button>
        }
      />

      <div className="mt-6 grid gap-3 md:grid-cols-2">
        <UseAction
          icon={<Link2 />}
          title="Copy project link"
          body={
            projectLinkAvailable && strongestProject
              ? strongestProject.title
              : strongestProject
                ? "Publish or link-share this project before copying a reviewer-facing link."
                : "Add one project before sending a project-specific project link."
          }
          disabled={!projectLinkAvailable}
          onClick={onCopyProjectLink}
        />
        <UseAction
          icon={<Send />}
          title="Copy goal snippet"
          body={goalKit.goal.description}
          onClick={onCopySendSnippet}
        />
        <UseAction
          icon={<Mail />}
          title="Open email draft"
          body="Use this when the next move is a direct send."
          href={mailtoHref}
        />
        <UseAction
          icon={<ShieldCheck />}
          title={witnessRequest.title}
          body={witnessRequest.body}
          loading={vouchLoading}
          onClick={onCopyVouchLink}
        />
        <UseAction
          icon={<ArrowUpRight />}
          title="Find opportunity fit"
          body="Use project to decide what is ready, weak, or missing before applying."
          href="/opportunities"
        />
        <UseAction
          icon={<ExternalLink />}
          title="Route into cohort"
          body="Use the current project page as the starting artifact for a structured project sprint."
          href="/cohorts"
        />
      </div>
      {strongestProjectUrl && projectLinkAvailable && (
        <Surface variant="solid" radius="md" padding="md" className="mt-4">
          <p className="truncate font-mono text-sm text-foreground-secondary">
            {strongestProjectUrl}
          </p>
        </Surface>
      )}
    </Surface>
  );
}

export function SendOrderPanel() {
  return (
    <Surface variant="panel" radius="xl" padding="lg">
      <h2 className="text-[16px] font-semibold text-foreground">Send order</h2>
      <div className="mt-4 space-y-3">
        {[
          "Send the strongest project link first.",
          "Ask for one specific vouch after they review it.",
          "Use signals to see whether they opened or clicked.",
        ].map((item, index) => (
          <div key={item} className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-glass-border bg-surface-elevated text-xs text-foreground">
              {index + 1}
            </span>
            <p className="text-sm leading-6 text-foreground-secondary">
              {item}
            </p>
          </div>
        ))}
      </div>
    </Surface>
  );
}

export function UsableProjectsPanel({
  builderHandle,
  projects,
}: {
  builderHandle: string;
  projects: Project[];
}) {
  return (
    <Surface variant="panel" radius="xl" padding="lg">
      <h2 className="text-[16px] font-semibold text-foreground">
        Usable projects
      </h2>
      <div className="mt-4 space-y-2">
        {projects.length > 0 ? (
          projects.slice(0, 4).map((project) => (
            <Surface
              as={Link}
              key={project.id}
              href={publicProjectPath(builderHandle, project)}
              variant="panel"
              radius="md"
              padding="sm"
              interactive
              className="flex items-center justify-between gap-3 text-sm"
            >
              <span className="truncate text-foreground">{project.title}</span>
              <ArrowUpRight
                size={14}
                strokeWidth={1.5}
                className="shrink-0 text-foreground-secondary"
              />
            </Surface>
          ))
        ) : (
          <p className="text-sm leading-6 text-foreground-secondary">
            Publish or link-share one project to unlock project-specific links.
          </p>
        )}
      </div>
    </Surface>
  );
}

function UseAction({
  icon,
  title,
  body,
  href,
  disabled = false,
  loading = false,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  href?: string;
  disabled?: boolean;
  loading?: boolean;
  onClick?: () => void;
}) {
  const content = (
    <>
      <div className="flex items-center gap-2 text-foreground">
        <span className="text-foreground-secondary [&_svg]:h-4 [&_svg]:w-4">
          {icon}
        </span>
        <span className="text-sm font-semibold">
          {loading ? "Working" : title}
        </span>
      </div>
      <p className="mt-2 text-left text-xs leading-5 text-foreground-secondary">
        {body}
      </p>
    </>
  );

  if (href) {
    return (
      <Surface
        as="a"
        href={href}
        variant="panel"
        radius="md"
        padding="md"
        interactive
        className="block"
      >
        {content}
      </Surface>
    );
  }

  return (
    <Surface
      as="button"
      type="button"
      variant="panel"
      radius="md"
      padding="md"
      interactive
      className="block w-full disabled:cursor-not-allowed disabled:opacity-50"
      disabled={disabled || loading}
      onClick={onClick}
    >
      {content}
    </Surface>
  );
}

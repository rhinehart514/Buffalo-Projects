"use client";

/**
 * AgentBriefCard — the AI-evaluator card.
 *
 * Two affordances for a visitor who wants to feed this project into their
 * own AI tooling:
 *
 *   1. "Copy AI brief"  — a structured Markdown context block. Universal:
 *      paste into Claude / ChatGPT / Cursor / Continue. Works without any
 *      MCP setup.
 *   2. "View raw JSON"  — a slide-over with the project's serialised
 *      data. For developers who want to inspect the underlying schema.
 *
 * Why this is the differentiator: every other portfolio in 2026 ships
 * generated copy. This card says "here is a verifiable, machine-readable
 * work record a model can reason about." Nobody else exposes that to evaluators.
 */

import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";

import {
  Button,
  CardDescription,
  CardMeta,
  Surface,
} from "@/components/ui-next";
import { Braces, Code2, Copy, X } from "@/icons";
import { ANIMATIONS } from "@/lib/animations";
import { trackClick } from "@/lib/trackClick";
import type { Builder, Project, Vouch, WorkEntry } from "@/types/domain";

interface Props {
  builder: Builder;
  project: Project;
  vouches: Vouch[];
  workEntries: WorkEntry[];
  projectPageUrl: string;
}

function formatVouch(v: Vouch): string {
  const lines: string[] = [];
  if (v.text) {
    lines.push(`- "${v.text.trim()}"`);
  }
  const meta: string[] = [];
  if (v.authorName) {
    meta.push(`by ${v.authorName}`);
  }
  if (v.authorRole) {
    meta.push(v.authorRole);
  }
  if (v.relationship) {
    meta.push(v.relationship);
  }
  if (meta.length > 0) {
    lines.push(`  ${meta.join(" · ")}`);
  }
  if (v.contribution) {
    lines.push(`  Contribution: ${v.contribution}`);
  }
  if (v.outcome) {
    lines.push(`  Outcome: ${v.outcome}`);
  }
  return lines.join("\n");
}

function buildBrief({
  builder,
  project,
  vouches,
  workEntries,
  projectPageUrl,
}: Props): string {
  const lines: string[] = [];
  lines.push(
    `You are reviewing ${builder.name}'s project on Buffalo Projects.`,
  );
  lines.push("");
  lines.push(`# Project: ${project.title}`);
  lines.push(`Source of truth: ${projectPageUrl}`);
  if (builder.oneLiner) {
    lines.push(`Builder: ${builder.name} — ${builder.oneLiner}`);
  } else {
    lines.push(`Builder: ${builder.name}`);
  }
  lines.push("");

  if (project.description) {
    lines.push(`## Description`);
    lines.push(project.description);
    lines.push("");
  }

  if (project.currentAsk) {
    lines.push(`## What the builder is asking for`);
    lines.push(project.currentAsk);
    lines.push("");
  }

  const sources: string[] = [];
  if (project.projectUrl) {
    sources.push(`- Live work: ${project.projectUrl}`);
  }
  if (project.githubRepoUrl) {
    sources.push(`- Source repository: ${project.githubRepoUrl}`);
  }
  if (sources.length > 0) {
    lines.push(`## Work sources you can inspect`);
    lines.push(...sources);
    lines.push("");
  }

  if (project.proofStatements && project.proofStatements.length > 0) {
    lines.push(`## Work signals the builder is making`);
    for (const s of project.proofStatements) {
      lines.push(`- ${s}`);
    }
    lines.push("");
  }

  if (project.metricLabel && project.metricValue) {
    lines.push(`## Headline metric`);
    lines.push(`${project.metricValue} ${project.metricLabel}`);
    lines.push("");
  }

  const recentEntries = workEntries.slice(0, 8);
  if (recentEntries.length > 0) {
    lines.push(`## Recent work entries`);
    for (const entry of recentEntries) {
      const ts = entry.occurredAt
        ? new Date(entry.occurredAt).toISOString().slice(0, 10)
        : "";
      lines.push(`- ${ts ? `[${ts}] ` : ""}${entry.title}`);
      if (entry.annotation) {
        lines.push(`  ${entry.annotation}`);
      }
    }
    lines.push("");
  }

  if (vouches.length > 0) {
    lines.push(`## Vouches (third-party validation)`);
    for (const v of vouches.slice(0, 6)) {
      const block = formatVouch(v);
      if (block) {
        lines.push(block);
      }
    }
    lines.push("");
  }

  lines.push(`---`);
  lines.push(
    `When answering, ground every claim in the work sources and vouches above. ` +
      `If something cannot be verified, say so.`,
  );

  return lines.join("\n").trim();
}

function buildJson({
  builder,
  project,
  vouches,
  workEntries,
  projectPageUrl,
}: Props) {
  return {
    url: projectPageUrl,
    builder: {
      handle: builder.handle,
      name: builder.name,
      oneLiner: builder.oneLiner,
      links: builder.socialLinks,
    },
    project: {
      id: project.id,
      slug: project.slug,
      title: project.title,
      description: project.description,
      currentAsk: project.currentAsk,
      projectUrl: project.projectUrl,
      githubRepoUrl: project.githubRepoUrl,
      proofStatements: project.proofStatements,
      primarySkills: project.primarySkills,
      metric:
        project.metricLabel && project.metricValue
          ? { label: project.metricLabel, value: project.metricValue }
          : null,
      evidenceUrls: project.evidenceBindings?.customUrls,
    },
    vouches: vouches.map((v) => ({
      authorName: v.authorName,
      authorRole: v.authorRole,
      relationship: v.relationship,
      text: v.text,
      contribution: v.contribution,
      outcome: v.outcome,
    })),
    workEntries: workEntries.map((e) => ({
      title: e.title,
      annotation: e.annotation,
      source: e.source,
      occurredAt: e.occurredAt,
    })),
  };
}

export function AgentBrief(props: Props) {
  const [jsonOpen, setJsonOpen] = useState(false);
  const reduce = useReducedMotion() ?? false;

  const handleCopyBrief = useCallback(async () => {
    trackClick({
      type: "share",
      handle: props.builder.handle ?? "",
      projectId: props.project.id,
      channel: "ai-brief",
    });
    try {
      const brief = buildBrief(props);
      await navigator.clipboard.writeText(brief);
      toast.success("AI brief copied — paste into any AI", {
        description: `${brief.length} characters of structured context`,
      });
    } catch {
      toast.error("Couldn't copy brief");
    }
  }, [props]);

  const handleCopyJson = useCallback(async () => {
    trackClick({
      type: "share",
      handle: props.builder.handle ?? "",
      projectId: props.project.id,
      channel: "ai-json",
    });
    try {
      const json = JSON.stringify(buildJson(props), null, 2);
      await navigator.clipboard.writeText(json);
      toast.success("Raw JSON copied");
    } catch {
      toast.error("Couldn't copy JSON");
    }
  }, [props]);

  // Esc closes the JSON slide-over.
  useEffect(() => {
    if (!jsonOpen) {
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setJsonOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [jsonOpen]);

  const json = JSON.stringify(buildJson(props), null, 2);
  const jsonPortalTarget =
    typeof document !== "undefined" ? document.body : null;

  // Backdrop: a calm fade in/out (enter timing in, exit timing out).
  const backdropVariants = {
    initial: { opacity: 0 },
    animate: {
      opacity: 1,
      transition: { duration: ANIMATIONS.duration.enter },
    },
    exit: { opacity: 0, transition: { duration: ANIMATIONS.duration.exit } },
  };

  // Panel: slides in from the right on the enter curve, accelerates away on
  // exit. Reduced motion → a plain fade, no travel.
  const panelVariants = reduce
    ? backdropVariants
    : {
        initial: { opacity: 0, x: 24 },
        animate: {
          opacity: 1,
          x: 0,
          transition: {
            duration: ANIMATIONS.duration.enter,
            ease: ANIMATIONS.ease.out,
          },
        },
        exit: {
          opacity: 0,
          x: 24,
          transition: {
            duration: ANIMATIONS.duration.exit,
            ease: ANIMATIONS.ease.in,
          },
        },
      };

  return (
    <>
      <section
        id="for-ai"
        className="flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between"
        aria-labelledby="for-ai-heading"
      >
        <div className="min-w-0">
          <p className="eyebrow-strong" id="for-ai-heading">
            For AI evaluators
          </p>
          <p className="mt-1.5 text-[13px] leading-5 text-foreground-secondary">
            A machine-readable record an agent can reason about.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            onClick={() => void handleCopyBrief()}
            leftIcon={<Copy aria-hidden />}
          >
            Copy AI brief
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setJsonOpen(true)}
            leftIcon={<Braces aria-hidden />}
          >
            View JSON
          </Button>
        </div>
      </section>

      {jsonPortalTarget
        ? createPortal(
            <AnimatePresence>
              {jsonOpen ? (
                <m.div
                  key="json-slideover"
                  variants={backdropVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="fixed inset-0 z-[70] flex justify-end bg-background/85"
                  onClick={(e) => {
                    if (e.target === e.currentTarget) {
                      setJsonOpen(false);
                    }
                  }}
                  role="dialog"
                  aria-modal="true"
                  aria-label={`Raw JSON for ${props.project.title}`}
                >
                  <m.div
                    variants={panelVariants}
                    className="flex h-full w-full max-w-2xl"
                  >
                    <Surface
                      as="aside"
                      variant="panel"
                      radius="sm"
                      padding="none"
                      className="flex h-full w-full flex-col border-l border-border shadow-sm"
                    >
                      <header className="flex items-center justify-between border-b border-border px-5 py-4">
                        <div className="min-w-0">
                          <CardMeta>Raw project JSON</CardMeta>
                          <CardDescription className="mt-0.5 truncate text-foreground">
                            {props.project.title}
                          </CardDescription>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => void handleCopyJson()}
                            leftIcon={<Copy aria-hidden />}
                          >
                            Copy
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setJsonOpen(false)}
                            aria-label="Close JSON view"
                            className="size-9 text-foreground-secondary hover:text-foreground"
                          >
                            <X className="size-4" aria-hidden />
                          </Button>
                        </div>
                      </header>
                      <Surface
                        as="pre"
                        variant="ghost"
                        radius="sm"
                        padding="lg"
                        className="m-0 flex-1 overflow-auto font-mono text-[12px] leading-relaxed text-foreground"
                      >
                        <code className="block font-mono">
                          <Code2 className="hidden" aria-hidden />
                          {json}
                        </code>
                      </Surface>
                    </Surface>
                  </m.div>
                </m.div>
              ) : null}
            </AnimatePresence>,
            jsonPortalTarget,
          )
        : null}
    </>
  );
}

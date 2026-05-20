"use client";

import Link from "next/link";
import type { ComponentType } from "react";

import { Button, PageHeader, PageShell } from "@/components/ui-next";
import type { Program } from "@/types/program";

/**
 * Builder-side Discover.
 *
 * Auth-only counterpart to the public /discover surface. Surfaces the
 * supply-side programs feed (real, paste-a-URL posts), community browse,
 * and a pointer to the developer/agent docs.
 */
interface DiscoverScreenProps {
  programs: Program[];
  ProgramCardComponent: ComponentType<{ program: Program }>;
}

export function DiscoverScreen({
  programs,
  ProgramCardComponent,
}: DiscoverScreenProps) {
  return (
    <PageShell contentClassName="max-w-[1120px] pb-24">
      <PageHeader
        eyebrow="Buffalo Projects"
        title="Discover"
        description="Programs, community, and the agent feed. Free."
      />

      {/* OPEN PROGRAMS */}
      <section className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
              Programs ·{" "}
              {programs.length === 0 ? "Be the first" : "Recently posted"}
            </p>
            <h2 className="mt-3 text-[24px] font-semibold leading-[1.15] tracking-[-0.01em] text-foreground md:text-[28px]">
              {programs.length === 0
                ? "Paste a URL — Buffalo extracts the rest."
                : "What's open right now."}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm">
              <Link href="/app/programs/new">Post a program</Link>
            </Button>
            <Button asChild size="sm" variant="secondary">
              <Link href="/programs">All programs</Link>
            </Button>
          </div>
        </div>

        {programs.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-glass-border bg-glass-fill p-7 text-[14px] leading-[1.55] text-foreground-secondary md:p-8">
            Buffalo Programs is supply-side. Anyone signed in can paste a Lu.ma,
            Eventbrite, Linktree, or any URL and Buffalo extracts a canonical,
            agent-readable shape. Post the first one →{" "}
            <Link
              href="/app/programs/new"
              className="font-medium text-foreground underline underline-offset-2"
            >
              /app/programs/new
            </Link>
            .
          </div>
        ) : (
          <div className="mt-6 grid gap-px overflow-hidden rounded-2xl border border-glass-border bg-glass-border">
            {programs.map((p) => (
              <ProgramCardComponent key={p.id} program={p} />
            ))}
          </div>
        )}
      </section>

      {/* COMMUNITY BROWSE */}
      <section className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-glass-border bg-glass-border md:grid-cols-3">
        {COMMUNITY_TILES.map((tile) => (
          <Link
            key={tile.id}
            href={tile.href}
            className="group flex flex-col bg-background p-7 transition-colors hover:bg-glass-fill md:p-8"
          >
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
              {tile.eyebrow}
            </p>
            <h3 className="mt-4 text-[18px] font-semibold leading-[1.2] tracking-[-0.005em] text-foreground">
              {tile.title}
            </h3>
            <p className="mt-2 flex-1 text-[13.5px] leading-[1.55] text-foreground-secondary">
              {tile.body}
            </p>
            <span className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground transition-all group-hover:gap-2.5">
              {tile.cta} →
            </span>
          </Link>
        ))}
      </section>

      {/* DEVELOPER POINTER */}
      <section className="mt-8 grid gap-6 rounded-2xl border border-glass-border bg-foreground/[0.02] p-7 md:grid-cols-[1fr_auto] md:items-center md:p-9">
        <div className="max-w-[60ch]">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            For developers + agents
          </p>
          <h2 className="mt-4 text-[20px] font-semibold leading-[1.2] tracking-[-0.01em] text-foreground md:text-[22px]">
            Programs and profiles are MCP-readable.
          </h2>
          <p className="mt-3 text-[14px] leading-[1.55] text-foreground-secondary">
            <code className="font-mono text-foreground">/api/programs</code> is
            the canonical feed. Hook Buffalo into Claude or Cursor — same schema
            everywhere.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="secondary">
            <Link href="/developers">Open developer docs</Link>
          </Button>
          <Button asChild size="sm" variant="ghost">
            <Link href="/agents">Agent guide</Link>
          </Button>
        </div>
      </section>
    </PageShell>
  );
}

const COMMUNITY_TILES = [
  {
    id: "buffalo",
    eyebrow: "Place",
    title: "Builders in Buffalo, NY",
    body: "Students at UB, Buff State, Canisius, and the rest — ranked by what they shipped.",
    cta: "Browse Buffalo",
    href: "/in/buffalo",
  },
  {
    id: "mentors",
    eyebrow: "Mentors",
    title: "Find a mentor or recruiter",
    body: "People who vouch for shipped work. Reach out, share your profile, build a relationship.",
    cta: "How vouches work",
    href: "/mentors",
  },
  {
    id: "orgs",
    eyebrow: "Orgs",
    title: "See who's looking",
    body: "Orgs and recruiters searching for builders by what they shipped. Make sure they can find you.",
    cta: "Open Discover",
    href: "/discover",
  },
];

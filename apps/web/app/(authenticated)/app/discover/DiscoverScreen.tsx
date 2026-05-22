"use client";

import Link from "next/link";

import { ProgramCard } from "../../../(public)/programs/components/ProgramCard";

import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardMeta,
  CardTitle,
  PageHeader,
  PageShell,
  Surface,
} from "@/components/ui-next";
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
}

export function DiscoverScreen({ programs }: DiscoverScreenProps) {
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
            <h2 className="mt-3 text-[24px] font-semibold leading-[1.15] tracking-normal text-foreground md:text-[28px]">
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
          <Card variant="note" padding="lg" radius="lg" className="mt-6">
            <CardDescription>
              Buffalo Programs is supply-side. Anyone signed in can paste a
              Lu.ma, Eventbrite, Linktree, or any URL and Buffalo extracts a
              canonical, agent-readable shape. Post the first one →{" "}
              <Link
                href="/app/programs/new"
                className="font-medium text-foreground underline underline-offset-2"
              >
                /app/programs/new
              </Link>
              .
            </CardDescription>
          </Card>
        ) : (
          <Surface
            variant="panel"
            radius="lg"
            padding="none"
            className="mt-6 grid gap-px overflow-hidden bg-border"
          >
            {programs.map((p) => (
              <ProgramCard key={p.id} program={p} />
            ))}
          </Surface>
        )}
      </section>

      {/* COMMUNITY BROWSE */}
      <Surface
        as="section"
        variant="panel"
        radius="lg"
        padding="none"
        className="mt-10 grid gap-px overflow-hidden bg-border md:grid-cols-3"
      >
        {COMMUNITY_TILES.map((tile) => (
          <Link
            key={tile.id}
            href={tile.href}
            className="group block bg-card no-underline transition-colors hover:bg-muted/45 hover:no-underline focus-visible:no-underline"
          >
            <Card
              variant="ghost"
              padding="lg"
              radius="sm"
              className="flex h-full flex-col border-0"
            >
              <CardMeta>{tile.eyebrow}</CardMeta>
              <CardTitle className="mt-4 text-[18px]">{tile.title}</CardTitle>
              <CardContent className="mt-2 flex flex-1 gap-0 p-0">
                <CardDescription className="flex-1 text-[13.5px]">
                  {tile.body}
                </CardDescription>
                <span className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground transition-all group-hover:gap-2.5">
                  {tile.cta} →
                </span>
              </CardContent>
            </Card>
          </Link>
        ))}
      </Surface>

      {/* DEVELOPER POINTER */}
      <Card
        variant="default"
        padding="lg"
        radius="lg"
        className="mt-8 grid gap-6 md:grid-cols-[1fr_auto] md:items-center"
      >
        <div className="max-w-[60ch]">
          <CardMeta>For developers + agents</CardMeta>
          <CardTitle className="mt-4 text-[20px] md:text-[22px]">
            Programs and profiles are MCP-readable.
          </CardTitle>
          <CardDescription className="mt-3 text-[14px]">
            <code className="font-mono text-foreground">/api/programs</code> is
            the canonical feed. Hook Buffalo into Claude or Cursor — same schema
            everywhere.
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="secondary">
            <Link href="/developers">Open developer docs</Link>
          </Button>
          <Button asChild size="sm" variant="ghost">
            <Link href="/agents">Agent guide</Link>
          </Button>
        </div>
      </Card>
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

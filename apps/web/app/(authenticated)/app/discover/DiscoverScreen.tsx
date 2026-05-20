"use client";

import Link from "next/link";

import { Button, PageHeader, PageShell } from "@/components/ui-next";

/**
 * Builder-side Discover.
 *
 * Auth-only counterpart to the public /discover surface. Honest about
 * what's live (community browse, mentor pointer) and what isn't (open
 * programs needs orgs to post first). No stub teaser cards.
 */
export function DiscoverScreen() {
  return (
    <PageShell contentClassName="max-w-[1120px] pb-24">
      <PageHeader
        eyebrow="Buffalo Projects"
        title="Discover"
        description="Find people, places, and programs across the network. Free."
      />

      {/* OPEN PROGRAMS */}
      <section className="mt-12 rounded-2xl border border-glass-border bg-background p-7 md:p-9">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-[44ch]">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
              Programs
            </p>
            <h2 className="mt-4 text-[24px] font-semibold leading-[1.15] tracking-[-0.01em] text-foreground md:text-[28px]">
              No open programs yet.
            </h2>
            <p className="mt-3 text-[14px] leading-[1.55] text-foreground-secondary">
              Programs, cohorts, internships and grants show up here as orgs
              post them. Free for orgs to post, free for you to apply.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="secondary">
              <Link href="/discover/signup">Post a program</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* COMMUNITY BROWSE */}
      <section className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-glass-border bg-glass-border md:grid-cols-3">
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
            For developers
          </p>
          <h2 className="mt-4 text-[20px] font-semibold leading-[1.2] tracking-[-0.01em] text-foreground md:text-[22px]">
            Your profile is MCP-readable and CLI-driveable.
          </h2>
          <p className="mt-3 text-[14px] leading-[1.55] text-foreground-secondary">
            Push project.md from the terminal. Hook Buffalo into Claude or
            Cursor. Same schema everywhere.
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

"use client";

import {
  IconBriefcase,
  IconCalendarEvent,
  IconCash,
  IconTrophy,
  IconUsers,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import Link from "next/link";
import type { ComponentType } from "react";

import { staggerContainer, staggerItem } from "@/lib/motion";

/* ── Preview categories ── */

interface PreviewCategory {
  label: string;
  description: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: ComponentType<any>;
  count: string;
}

const previewCategories: PreviewCategory[] = [
  {
    label: "Grants & Funding",
    description: "Local and federal funding for early-stage builders",
    icon: IconCash,
    count: "10+",
  },
  {
    label: "Internships",
    description: "Paid roles at Buffalo-area startups",
    icon: IconBriefcase,
    count: "5+",
  },
  {
    label: "Events",
    description: "Pitch nights, meetups, and startup weekends",
    icon: IconCalendarEvent,
    count: "8+",
  },
  {
    label: "Mentorship",
    description: "1-on-1 guidance from experienced founders",
    icon: IconUsers,
    count: "4+",
  },
  {
    label: "Competitions",
    description: "Pitch competitions with real prizes",
    icon: IconTrophy,
    count: "3+",
  },
];

/* ── Teaser Board ── */

export function OpportunitiesBoard() {
  return (
    <div className="text-foreground selection:bg-primary/20">
      <div className="px-6 md:px-12 lg:px-20 py-12 md:py-16 max-w-4xl space-y-8">
        {/* Header */}
        <div>
          <p className="text-[10px] font-mono text-primary/70 uppercase tracking-wider mb-2">
            Buffalo Ecosystem
          </p>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
            Opportunities
          </h1>
          <p className="mt-3 text-base text-muted-foreground">
            A curated directory of grants, internships, events, and mentorship
            for Buffalo builders — coming soon.
          </p>
        </div>

        {/* Coming soon banner */}
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-6 text-center space-y-2">
          <p className="text-xs font-medium text-primary uppercase tracking-wider">
            Coming Soon
          </p>
          <p className="text-sm text-foreground font-medium">
            We&apos;re curating opportunities matched to what you&apos;re
            building.
          </p>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            Sign up to get notified when the opportunity board launches — and to
            get matched based on your projects.
          </p>
          <Link
            href="/signup"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-foreground hover:brightness-110 transition-all mt-3"
          >
            Join to get matched
            <span className="text-foreground/70">&rarr;</span>
          </Link>
        </div>

        {/* Preview grid */}
        <m.div
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          variants={staggerContainer}
          initial="hidden"
          animate="show"
        >
          {previewCategories.map((cat) => (
            <m.div
              key={cat.label}
              variants={staggerItem}
              className="rounded-xl border border-border bg-card p-5 space-y-3 opacity-75"
            >
              <div className="flex items-center justify-between">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                  <cat.icon size={16} stroke={1.5} className="text-primary" />
                </div>
                <span className="text-xs font-medium text-muted-foreground/50">
                  {cat.count}
                </span>
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-foreground leading-snug">
                  {cat.label}
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {cat.description}
                </p>
              </div>
            </m.div>
          ))}
        </m.div>

        {/* Get involved */}
        <div className="rounded-xl border border-border bg-card p-8 space-y-6">
          <div>
            <p className="text-[10px] font-mono text-primary/70 uppercase tracking-wider mb-2">
              Get involved
            </p>
            <h2 className="text-xl font-semibold text-foreground">
              Support the builders here
            </h2>
            <p className="mt-2 text-sm text-muted-foreground max-w-lg">
              You don&apos;t have to be building something to make an impact.
              Post opportunities, vouch for builders you know, or share your
              expertise.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Link
              href="/mentor"
              className="rounded-lg border border-border bg-surface p-4 hover:border-primary/30 transition-colors no-underline"
            >
              <p className="text-sm font-medium text-foreground">
                Give feedback or mentor
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Office hours, intros, async feedback — you choose.
              </p>
            </Link>
            <Link
              href="/for-organizations"
              className="rounded-lg border border-border bg-surface p-4 hover:border-primary/30 transition-colors no-underline"
            >
              <p className="text-sm font-medium text-foreground">
                Set up your organization
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Private dashboard, auto-matched builders, LinkedIn linked.
              </p>
            </Link>
            <Link
              href="/builders"
              className="rounded-lg border border-border bg-surface p-4 hover:border-primary/30 transition-colors no-underline"
            >
              <p className="text-sm font-medium text-foreground">
                Browse builders
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                See who&apos;s building, vouch for someone you know.
              </p>
            </Link>
          </div>
        </div>

        {/* Submit CTA */}
        <div className="rounded-xl border border-dashed border-border bg-card/50 p-8 text-center space-y-2">
          <p className="text-sm font-medium text-foreground">
            Know an opportunity we should list?
          </p>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            We&apos;re curating grants, programs, and resources for Buffalo
            builders. Reach out to add yours.
          </p>
          <a
            href="mailto:laney@buffaloprojects.com?subject=Opportunity Submission"
            className="inline-block mt-2 text-xs font-medium text-primary hover:text-primary/80 transition-colors"
          >
            Submit an opportunity &rarr;
          </a>
        </div>
      </div>
    </div>
  );
}

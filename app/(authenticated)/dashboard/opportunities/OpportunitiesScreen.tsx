"use client";

import {
  IconBriefcase,
  IconCalendarEvent,
  IconCash,
  IconTrophy,
  IconUsers,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import type { ComponentType } from "react";

import { PageShell } from "@/components/page-shell";
import { dashboardStagger, staggerItem } from "@/lib/animations";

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

/* ── Component ── */

export function OpportunitiesScreen() {
  return (
    <PageShell
      title="Opportunities"
      subtitle="A curated directory of grants, internships, events, and mentorship — coming soon"
      maxWidth="4xl"
    >
      {/* Coming soon banner */}
      <div className="rounded-xl border border-primary/20 bg-primary/5 p-6 text-center space-y-2 mb-8">
        <p className="text-xs font-medium text-primary uppercase tracking-wider">
          Coming Soon
        </p>
        <p className="text-sm text-foreground font-medium">
          We&apos;re building a curated opportunity board for Buffalo builders.
        </p>
        <p className="text-xs text-muted-foreground max-w-md mx-auto">
          Matched to your projects, skills, and stage. Get notified when
          opportunities land that fit what you&apos;re building.
        </p>
      </div>

      {/* Preview grid */}
      <m.div
        variants={dashboardStagger}
        initial="initial"
        animate="animate"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        {previewCategories.map((cat) => (
          <m.div
            key={cat.label}
            variants={staggerItem}
            className="group rounded-xl border border-border bg-card p-5 space-y-3 opacity-75"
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

      {/* CTA */}
      <div className="mt-10 rounded-xl border border-dashed border-border bg-card/50 p-8 text-center space-y-2">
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
    </PageShell>
  );
}

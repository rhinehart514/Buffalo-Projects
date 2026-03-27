"use client";

import {
  IconBriefcase,
  IconCalendarEvent,
  IconCash,
  IconLayoutGrid,
  IconTrophy,
  IconUsers,
  IconBookmark,
  IconBookmarkFilled,
  IconExternalLink,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import { useState, useMemo, type ComponentType } from "react";

import { PageShell } from "@/components/page-shell";
import { dashboardStagger, staggerItem } from "@/lib/animations";

/* ── Category definitions ── */

interface Category {
  id: string;
  label: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  icon: ComponentType<any>;
}

const categories: Category[] = [
  { id: "all", label: "All", icon: IconLayoutGrid },
  { id: "grants", label: "Grants & Funding", icon: IconCash },
  { id: "internships", label: "Internships", icon: IconBriefcase },
  { id: "events", label: "Events", icon: IconCalendarEvent },
  { id: "mentorship", label: "Mentorship", icon: IconUsers },
  { id: "competitions", label: "Competitions", icon: IconTrophy },
];

/* ── Opportunity data ── */

interface Opportunity {
  id: string;
  category: string;
  title: string;
  org: string;
  description: string;
  tags: string[];
  featured?: boolean;
}

const opportunities: Opportunity[] = [
  {
    id: "1",
    category: "competitions",
    title: "43North Startup Competition",
    org: "43North",
    description:
      "Annual startup competition with $5M+ in prizes. Open to startups from any industry worldwide, with winners relocating to Buffalo.",
    tags: ["$5M in prizes", "Annual", "Any industry"],
    featured: true,
  },
  {
    id: "2",
    category: "grants",
    title: "Innovation Hot Spot Grants",
    org: "UB Office of Economic Development",
    description:
      "Early-stage grants and support for startups in the Western New York region. Funding for prototyping, market validation, and initial growth.",
    tags: ["Early-stage", "WNY", "Up to $50K"],
  },
  {
    id: "3",
    category: "events",
    title: "1 Million Cups Buffalo",
    org: "Kauffman Foundation",
    description:
      "Weekly pitch practice and feedback sessions for entrepreneurs. Present your startup to a community of builders and mentors.",
    tags: ["Weekly", "Free", "Pitch practice"],
  },
  {
    id: "4",
    category: "mentorship",
    title: "SCORE Buffalo Niagara",
    org: "SCORE",
    description:
      "Free one-on-one mentoring from experienced business professionals. Get guidance on business planning, marketing, and growth.",
    tags: ["Free", "1-on-1", "All stages"],
  },
  {
    id: "5",
    category: "internships",
    title: "Buffalo Startup Internships",
    org: "Tech Buffalo & Partners",
    description:
      "Paid internship opportunities at Buffalo-area startups. Roles in engineering, design, marketing, and operations.",
    tags: ["Paid", "Multiple roles", "Startups"],
  },
  {
    id: "6",
    category: "grants",
    title: "SBIR/STTR Programs",
    org: "Federal Government",
    description:
      "Federal research funding for small businesses developing innovative technology. Phase I grants up to $275K, Phase II up to $1M.",
    tags: ["Up to $1M", "Tech-focused", "Federal"],
  },
  {
    id: "7",
    category: "competitions",
    title: "UB Panasci Competition",
    org: "UB School of Management",
    description:
      "Annual business plan competition for UB students and alumni. Cash prizes and mentorship for winning teams.",
    tags: ["Students", "Cash prizes", "Annual"],
  },
  {
    id: "8",
    category: "events",
    title: "Tech Buffalo Meetups",
    org: "Tech Buffalo",
    description:
      "Regular meetups for developers, designers, and founders in the Buffalo tech ecosystem. Networking, talks, and demos.",
    tags: ["Monthly", "Free", "Networking"],
  },
  {
    id: "9",
    category: "mentorship",
    title: "Techstars Mentor Network",
    org: "Techstars",
    description:
      "Connect with experienced startup mentors through the Techstars global network. Guidance on fundraising, product, and scaling.",
    tags: ["Global network", "Application", "Growth-stage"],
  },
  {
    id: "10",
    category: "grants",
    title: "NY State Innovation Fund",
    org: "Empire State Development",
    description:
      "State-backed funding for innovative businesses creating jobs in New York. Tax credits, grants, and low-interest loans.",
    tags: ["State funding", "Tax credits", "Job creation"],
  },
  {
    id: "11",
    category: "internships",
    title: "Z80 Labs Co-op Program",
    org: "Z80 Labs",
    description:
      "Work alongside startups at Buffalo's premier tech incubator. Hands-on experience building real products with real users.",
    tags: ["Incubator", "Hands-on", "Tech"],
  },
  {
    id: "12",
    category: "events",
    title: "Startup Weekend Buffalo",
    org: "Techstars",
    description:
      "54-hour weekend event where you pitch an idea, form a team, and launch a startup. Mentors, prizes, and community.",
    tags: ["Weekend", "Teams", "Launch"],
  },
];

/* ── Component ── */

export function OpportunitiesScreen() {
  const [activeCategory, setActiveCategory] = useState("all");
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    if (activeCategory === "all") {
      return opportunities;
    }
    return opportunities.filter((o) => o.category === activeCategory);
  }, [activeCategory]);

  const toggleSave = (id: string) => {
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const categoryLabel = (id: string) =>
    categories.find((c) => c.id === id)?.label ?? id;

  return (
    <PageShell
      title="Opportunities"
      subtitle="Grants, internships, events, and mentorship from the Buffalo ecosystem"
      maxWidth="6xl"
    >
      {/* ── Category filters ── */}
      <div className="flex flex-wrap gap-2 mb-8">
        {categories.map((cat) => {
          const active = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                active
                  ? "bg-primary text-foreground"
                  : "bg-card border border-border text-muted-foreground hover:text-foreground hover:border-primary/30"
              }`}
            >
              <cat.icon size={14} stroke={1.5} />
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* ── Results count ── */}
      <p className="text-xs text-muted-foreground mb-4">
        {filtered.length}{" "}
        {filtered.length === 1 ? "opportunity" : "opportunities"}
        {activeCategory !== "all" && ` in ${categoryLabel(activeCategory)}`}
        {savedIds.size > 0 && (
          <span className="ml-2 text-primary">
            &middot; {savedIds.size} saved
          </span>
        )}
      </p>

      {/* ── Opportunity grid ── */}
      <m.div
        variants={dashboardStagger}
        initial="initial"
        animate="animate"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        key={activeCategory}
      >
        {filtered.map((opp) => {
          const saved = savedIds.has(opp.id);
          const CatIcon =
            categories.find((c) => c.id === opp.category)?.icon ??
            IconBriefcase;
          return (
            <m.div
              key={opp.id}
              variants={staggerItem}
              className={`group relative rounded-xl border bg-card p-5 space-y-3 transition-all hover:border-primary/30 ${
                opp.featured
                  ? "border-primary/20 ring-1 ring-primary/10"
                  : "border-border"
              }`}
            >
              {/* Featured badge */}
              {opp.featured && (
                <div className="absolute -top-2.5 left-4">
                  <span className="inline-flex items-center rounded-full bg-primary px-2 py-0.5 text-[9px] font-semibold text-foreground uppercase tracking-wider">
                    Featured
                  </span>
                </div>
              )}

              {/* Header */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                    <CatIcon size={16} stroke={1.5} className="text-primary" />
                  </div>
                  <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                    {categoryLabel(opp.category)}
                  </span>
                </div>
                <button
                  onClick={() => toggleSave(opp.id)}
                  className="shrink-0 text-muted-foreground/40 hover:text-primary transition-colors"
                  aria-label={saved ? "Unsave opportunity" : "Save opportunity"}
                >
                  {saved ? (
                    <IconBookmarkFilled
                      size={18}
                      stroke={1.5}
                      className="text-primary"
                    />
                  ) : (
                    <IconBookmark size={18} stroke={1.5} />
                  )}
                </button>
              </div>

              {/* Content */}
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-foreground leading-snug">
                  {opp.title}
                </h3>
                <p className="text-[11px] text-muted-foreground/70">
                  {opp.org}
                </p>
              </div>

              <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                {opp.description}
              </p>

              {/* Tags */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {opp.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-block rounded-full bg-muted/80 px-2 py-0.5 text-[10px] text-muted-foreground"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              {/* Hover action */}
              <div className="pt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:text-primary/80 transition-colors">
                  Learn more
                  <IconExternalLink size={12} stroke={1.5} />
                </button>
              </div>
            </m.div>
          );
        })}
      </m.div>

      {/* ── Bottom CTA ── */}
      <div className="mt-10 rounded-xl border border-dashed border-border bg-card/50 p-8 text-center space-y-2">
        <p className="text-sm font-medium text-foreground">
          Know an opportunity we should list?
        </p>
        <p className="text-xs text-muted-foreground max-w-md mx-auto">
          We&apos;re building a curated directory of grants, programs, and
          resources for Buffalo builders. Reach out to add yours.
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

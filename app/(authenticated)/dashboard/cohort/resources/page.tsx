"use client";

import { IconLock } from "@tabler/icons-react";
import { m } from "framer-motion";
import { useState } from "react";

import { ResourceCard } from "./components/ResourceCard";

import { PageShell } from "@/components/page-shell";
import { staggerContainer } from "@/lib/animations";
import { useAuthStore } from "@/stores/authStore";

const BUFFALO_RESOURCES = [
  {
    name: "Tech Buffalo",
    description:
      "Regional tech community connecting builders, companies, and organizations across Western New York.",
    url: "https://techbuffalo.org",
    category: "Organizations",
  },
  {
    name: "43North",
    description:
      "$5M startup competition bringing high-growth startups to Buffalo with investment and support.",
    url: "https://www.43north.org",
    category: "Funding",
  },
  {
    name: "Launch NY",
    description:
      "Venture development organization providing mentorship, connections, and investment across Upstate NY.",
    url: "https://launchny.org",
    category: "Funding",
  },
  {
    name: "Techstars Buffalo",
    description:
      "Accelerator program for early-stage startups with mentorship and investment.",
    url: "https://www.techstars.com",
    category: "Funding",
  },
  {
    name: "Buffalo CoWorks",
    description:
      "Coworking space in downtown Buffalo with flexible plans for founders and remote workers.",
    url: "https://buffalocoworks.com",
    category: "Coworking",
  },
  {
    name: "Dig Coworking",
    description:
      "Community-focused coworking in the Cobblestone District with events and networking.",
    url: "https://digbuffalo.com",
    category: "Coworking",
  },
  {
    name: "Z80 Labs",
    description:
      "Tech incubator in the Seneca One tower, home to startups and tech companies.",
    url: "https://z80labs.com",
    category: "Coworking",
  },
  {
    name: "1 Million Cups Buffalo",
    description:
      "Weekly meetup for entrepreneurs to present and get feedback on their ventures.",
    url: "https://www.1millioncups.com/buffalo",
    category: "Events",
  },
  {
    name: "Startup Weekend Buffalo",
    description:
      "54-hour event where developers, designers, and business minds build startups.",
    url: "https://startupweekend.org",
    category: "Events",
  },
  {
    name: "UB School of Management",
    description:
      "Entrepreneurship programs, competitions, and resources for student founders.",
    url: "https://management.buffalo.edu",
    category: "Education",
  },
  {
    name: "WNY Venture Association",
    description:
      "Angel investor network connecting startups with local capital and mentors.",
    url: "https://wnyventure.org",
    category: "Funding",
  },
  {
    name: "Buffalo Startup Week",
    description:
      "Annual week-long festival celebrating and supporting the Buffalo startup ecosystem.",
    url: "https://startupweek.co",
    category: "Events",
  },
] as const;

const CATEGORIES = [
  "All",
  "Coworking",
  "Funding",
  "Events",
  "Organizations",
  "Education",
] as const;

const AI_COURSES = [
  {
    title: "Prompt Engineering for Builders",
    time: "45 min",
    difficulty: "Beginner",
  },
  {
    title: "Vibe Coding with Cursor & Claude",
    time: "60 min",
    difficulty: "Intermediate",
  },
  { title: "AI Agent Workflows", time: "90 min", difficulty: "Advanced" },
  {
    title: "Building with AI APIs",
    time: "60 min",
    difficulty: "Intermediate",
  },
];

export default function CohortResourcesPage() {
  const { builderMode } = useAuthStore();
  const [activeCategory, setActiveCategory] = useState<string>("All");

  const filteredResources =
    activeCategory === "All"
      ? BUFFALO_RESOURCES
      : BUFFALO_RESOURCES.filter((r) => r.category === activeCategory);

  const isCohort = builderMode === "cohort";

  return (
    <PageShell
      title="Resources"
      subtitle={`${BUFFALO_RESOURCES.length} resources for Buffalo builders`}
    >
      <div className="space-y-10">
        {/* ── Buffalo Ecosystem ── */}
        <section>
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-4">
            Buffalo Ecosystem
          </p>

          {/* Category filters */}
          <div className="flex flex-wrap gap-2 mb-6">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
                  activeCategory === cat
                    ? "bg-primary/10 text-primary border border-primary/20"
                    : "bg-card text-muted-foreground border border-border hover:border-foreground/15 hover:text-foreground"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <m.div
            variants={staggerContainer}
            initial="initial"
            animate="animate"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            {filteredResources.map((resource) => (
              <ResourceCard key={resource.name} {...resource} />
            ))}
          </m.div>
        </section>

        {/* ── AI Training ── */}
        <section>
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-4">
            AI Training
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {AI_COURSES.map((course) => (
              <div
                key={course.title}
                className={`relative rounded-xl border bg-card p-5 ${
                  isCohort
                    ? "border-border hover:border-foreground/10 transition-all cursor-pointer"
                    : "border-border/50"
                }`}
              >
                {!isCohort && (
                  <div className="absolute inset-0 rounded-xl bg-background/60 backdrop-blur-[2px] flex items-center justify-center z-10">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <IconLock size={14} />
                      Available with cohort membership
                    </div>
                  </div>
                )}
                <h3 className="text-sm font-semibold text-foreground mb-1">
                  {course.title}
                </h3>
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-[10px] text-muted-foreground">
                    {course.time}
                  </span>
                  <span className="text-[10px] rounded-full border border-border px-2 py-0.5 text-muted-foreground">
                    {course.difficulty}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </PageShell>
  );
}

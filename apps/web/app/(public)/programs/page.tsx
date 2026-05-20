import type { Metadata } from "next";
import Link from "next/link";

import { ProgramCard } from "./components/ProgramCard";

import { Button } from "@/components/ui-next";
import { listPrograms } from "@/services/programService";
import {
  PROGRAM_CATEGORIES,
  PROGRAM_CATEGORY_LABELS,
  type ProgramCategory,
} from "@/types/program";

export const revalidate = 60;

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "Programs — Buffalo Projects";
const DESCRIPTION =
  "Events, hackathons, cohorts, internships, fellowships, grants, residencies. Posted by anyone. Free. Agent-readable.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/programs`,
    siteName: "Buffalo Projects",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
  alternates: {
    canonical: `${SITE_URL}/programs`,
    types: {
      "application/json": `${SITE_URL}/api/programs`,
    },
  },
  robots: { index: true, follow: true },
};

interface ProgramsPageProps {
  searchParams: Promise<{ place?: string; category?: string }>;
}

export default async function ProgramsPage({
  searchParams,
}: ProgramsPageProps) {
  const { place, category } = await searchParams;
  const safeCategory =
    category && (PROGRAM_CATEGORIES as readonly string[]).includes(category)
      ? (category as ProgramCategory)
      : undefined;
  const safePlace =
    place && /^[a-z0-9-]{1,80}$/i.test(place) ? place : undefined;

  const programs = await listPrograms({
    placeSlug: safePlace,
    category: safeCategory,
    limit: 80,
    upcomingOnly: false,
  });

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Buffalo Projects — Programs",
    url: `${SITE_URL}/programs`,
    numberOfItems: programs.length,
    itemListElement: programs.slice(0, 50).map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${SITE_URL}/programs/${p.id}`,
      name: p.title,
    })),
  };

  const queryFor = (
    next: Partial<{ place: string | undefined; category: string | undefined }>,
  ) => {
    const params = new URLSearchParams();
    const p = next.place ?? safePlace;
    const c = next.category ?? safeCategory;
    if (p) {
      params.set("place", p);
    }
    if (c) {
      params.set("category", c);
    }
    const qs = params.toString();
    return qs ? `?${qs}` : "";
  };

  return (
    <div className="bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* HERO */}
      <section>
        <div className="mx-auto max-w-[1120px] px-6 pb-10 pt-20 md:px-10 md:pt-24">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Supply-side · Free
          </p>
          <h1 className="mt-6 text-[48px] font-semibold leading-[0.98] tracking-[-0.03em] text-foreground sm:text-[72px] md:text-[96px]">
            Programs.
          </h1>
          <p className="mt-7 max-w-[56ch] text-[16px] leading-[1.55] text-foreground-secondary md:text-[18px]">
            Events, hackathons, cohorts, internships, fellowships, grants,
            residencies. Anyone can post — paste a Lu.ma, Eventbrite, Linktree,
            or any URL and Buffalo extracts the structured shape.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="md">
              <Link href="/app/programs/new">Post a program</Link>
            </Button>
            <Button asChild size="md" variant="secondary">
              <Link href="/api/programs" prefetch={false}>
                JSON feed
              </Link>
            </Button>
            <Button asChild size="md" variant="ghost">
              <Link href="/agents">For agents</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* FILTERS */}
      <section className="border-t border-glass-border">
        <div className="mx-auto max-w-[1120px] px-6 py-6 md:px-10">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground-tertiary">
              Place
            </span>
            <Link
              href={`/programs${queryFor({ place: undefined })}`}
              className={`rounded-md border px-2.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                !safePlace
                  ? "border-foreground bg-foreground text-background"
                  : "border-glass-border bg-glass-fill text-foreground-secondary hover:text-foreground"
              }`}
            >
              Anywhere
            </Link>
            <Link
              href={`/programs${queryFor({ place: "buffalo" })}`}
              className={`rounded-md border px-2.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                safePlace === "buffalo"
                  ? "border-foreground bg-foreground text-background"
                  : "border-glass-border bg-glass-fill text-foreground-secondary hover:text-foreground"
              }`}
            >
              Buffalo, NY
            </Link>

            <span className="ml-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground-tertiary">
              Category
            </span>
            <Link
              href={`/programs${queryFor({ category: undefined })}`}
              className={`rounded-md border px-2.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                !safeCategory
                  ? "border-foreground bg-foreground text-background"
                  : "border-glass-border bg-glass-fill text-foreground-secondary hover:text-foreground"
              }`}
            >
              All
            </Link>
            {PROGRAM_CATEGORIES.map((cat) => (
              <Link
                key={cat}
                href={`/programs${queryFor({ category: cat })}`}
                className={`rounded-md border px-2.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                  safeCategory === cat
                    ? "border-foreground bg-foreground text-background"
                    : "border-glass-border bg-glass-fill text-foreground-secondary hover:text-foreground"
                }`}
              >
                {PROGRAM_CATEGORY_LABELS[cat]}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* LIST */}
      <section className="mx-auto max-w-[1120px] px-6 py-10 md:px-10 md:py-12">
        {programs.length === 0 ? (
          <div className="rounded-2xl border border-glass-border bg-glass-fill p-8 text-[14px] text-foreground-secondary">
            No programs match yet. Post the first one — paste a URL and Buffalo
            extracts the rest.
          </div>
        ) : (
          <div className="grid gap-px overflow-hidden rounded-2xl border border-glass-border bg-glass-border">
            {programs.map((p) => (
              <ProgramCard key={p.id} program={p} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

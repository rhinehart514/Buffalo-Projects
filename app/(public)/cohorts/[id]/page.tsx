import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CohortGrid } from "./CohortGrid";

import { listBuilders } from "@/services/acceleratorService";
import { getSiteUrl } from "@/utils/env";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ id: string }>;
}

/** Map "spring-2026" to { season: "Spring", year: "2026", label: "Spring 2026" } */
function parseCohortId(id: string): {
  season: string;
  year: string;
  label: string;
} | null {
  const parts = id.split("-");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return null;
  }
  const season = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
  const year = parts[1];
  return { season, year, label: `${season} ${year}` };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const parsed = parseCohortId(id);

  if (!parsed) {
    return { title: "Cohort Not Found — Buffalo Projects" };
  }

  const siteUrl = getSiteUrl();
  const title = `${parsed.label} Cohort — Buffalo Projects`;
  const description = `Meet the builders shipping real projects in the ${parsed.label} cohort.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [`${siteUrl}/og-default.png`],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`${siteUrl}/og-default.png`],
    },
  };
}

export default async function CohortShowcasePage({ params }: Props) {
  const { id } = await params;
  const parsed = parseCohortId(id);

  if (!parsed) {
    notFound();
  }

  let allBuilders: {
    handle: string;
    name: string;
    projectTitle: string;
    oneLiner: string | null;
    track: "builder" | "operator";
    tags: string[];
    avatarUrl: string | null;
    lastActiveAt: string;
  }[] = [];

  try {
    const builders = await listBuilders(id);
    allBuilders = builders
      .filter((b) => b.profilePublic)
      .map((b) => {
        const lastActive =
          b.lastActiveAt instanceof Date
            ? b.lastActiveAt
            : new Date(b.lastActiveAt as unknown as string);
        return {
          handle: b.handle,
          name: b.name,
          projectTitle: b.projectTitle,
          oneLiner: b.oneLiner ?? null,
          track: b.track,
          tags: b.tags,
          avatarUrl: b.avatarUrl ?? null,
          lastActiveAt: lastActive.toISOString(),
        };
      });
  } catch (_err) {
    // Firestore index may not exist yet — render empty state
  }

  if (allBuilders.length === 0) {
    return (
      <div className="px-6 md:px-12 lg:px-20 py-16 md:py-24 max-w-6xl mx-auto">
        <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center space-y-6">
          <div>
            <p className="text-base text-muted-foreground">
              This cohort hasn&apos;t started yet.
            </p>
            <p className="mt-2 text-sm text-foreground/30">Check back soon.</p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-full bg-primary text-foreground px-6 py-2.5 text-sm font-medium hover:bg-primary-hover transition-colors"
            >
              Apply for the next cohort &rarr;
            </Link>
            <Link
              href="/builders"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card text-muted-foreground px-6 py-2.5 text-sm font-medium hover:text-foreground/80 hover:border-border-hover transition-colors"
            >
              View all builders
            </Link>
            <Link
              href="/"
              className="text-sm text-muted-foreground hover:text-muted-foreground transition-colors"
            >
              Back to home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const startupCount = allBuilders.filter((b) => b.track === "builder").length;
  const operatorCount = allBuilders.filter(
    (b) => b.track === "operator",
  ).length;

  const siteUrl = getSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `Buffalo Projects — ${parsed.label} Cohort`,
    numberOfItems: allBuilders.length,
    itemListElement: allBuilders.map((b, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${siteUrl}/b/${b.handle}`,
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="px-6 md:px-12 lg:px-20 py-16 md:py-24 max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary/70 mb-2">
            {parsed.label.toUpperCase()} &middot; COHORT 1
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground md:text-5xl">
            Meet the Builders
          </h1>
          <p className="mt-3 text-base text-muted-foreground">
            <span className="text-foreground/30">
              {allBuilders.length} builder
              {allBuilders.length !== 1 ? "s" : ""}
            </span>
            {startupCount > 0 && (
              <span className="text-foreground/30">
                {" "}
                &middot; {startupCount} startup
              </span>
            )}
            {operatorCount > 0 && (
              <span className="text-foreground/30">
                {" "}
                &middot; {operatorCount} operator
              </span>
            )}
          </p>
        </div>

        <CohortGrid builders={allBuilders} />
      </div>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";

import { DirectoryBuilderCard } from "../../_components/DirectoryBuilderCard";

import { Button } from "@/components/ui-next";
import { searchBuildersForDiscovery } from "@/services/discoverySearchService";
import {
  BUFFALO_SCHOOL_LABELS,
  BUFFALO_SCHOOL_SLUGS,
} from "@/types/accelerator";

export const metadata: Metadata = {
  title: "Builders in Buffalo, NY — Buffalo Projects",
  description:
    "College builders in Buffalo, NY shipping software, research, food, design, civic, and creative work. Free, agent-readable proof pages. Browse by school.",
};

export default async function BuffaloRegionDirectoryPage() {
  const results = await searchBuildersForDiscovery({
    region: "wny",
    orgType: "recruiter",
    limit: 80,
  });

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-background">
      {/* HERO */}
      <section className="border-b border-glass-border">
        <div className="mx-auto max-w-[1120px] px-6 py-16 md:px-8 md:py-24">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Community · Buffalo, NY
          </p>
          <h1 className="mt-4 text-[56px] font-semibold leading-[1.02] tracking-[-0.025em] text-foreground md:text-[80px]">
            Buffalo, NY.
          </h1>
          <p className="mt-6 max-w-[640px] text-[16px] leading-[1.55] text-foreground-secondary md:text-[17px]">
            College builders across the city, shipping software, research, food,
            design, civic, and creative work. Browse by school below or rank by
            shipped work over in Discover.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="md">
              <Link href="/signup">Publish here</Link>
            </Button>
            <Button asChild size="md" variant="secondary">
              <Link href="/discover">Search by shipped work</Link>
            </Button>
            <Button asChild size="md" variant="ghost">
              <Link href="/mentors">Vouch for someone</Link>
            </Button>
          </div>

          <div className="mt-10 flex flex-wrap gap-2 text-[13px]">
            {BUFFALO_SCHOOL_SLUGS.filter((slug) => slug !== "other").map(
              (slug) => (
                <Link
                  key={slug}
                  href={`/at/${slug}`}
                  className="rounded-md border border-glass-border bg-glass-fill px-3 py-2 font-medium text-foreground-secondary transition-colors hover:border-glass-border-hover hover:text-foreground"
                >
                  {BUFFALO_SCHOOL_LABELS[slug]}
                </Link>
              ),
            )}
          </div>
        </div>
      </section>

      {/* DIRECTORY */}
      <section className="mx-auto max-w-[1120px] px-6 py-12 md:px-8 md:py-16">
        {results.total === 0 ? (
          <div className="rounded-[24px] border border-glass-border bg-glass-fill p-8">
            <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
              Be the first
            </p>
            <h2 className="mt-3 max-w-[28ch] text-[24px] font-semibold leading-[1.15] tracking-[-0.01em] text-foreground md:text-[28px]">
              Be the first builder in Buffalo to publish.
            </h2>
            <p className="mt-3 max-w-[52ch] text-[14px] leading-[1.55] text-foreground-secondary">
              Buffalo Projects is new. The first proof page from each city sets
              the standard for the next 100. Free, agent-readable, yours in
              three minutes.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="md">
                <Link href="/signup">Publish your work</Link>
              </Button>
              <Button asChild size="md" variant="ghost">
                <Link href="/example">See an example</Link>
              </Button>
            </div>
          </div>
        ) : (
          <>
            <p className="mb-4 text-[13px] text-foreground-secondary">
              {results.total} consenting builder
              {results.total === 1 ? "" : "s"} in Buffalo, NY, ranked by proof
              density.
            </p>
            <div className="space-y-4">
              {results.builders.map((builder) => (
                <DirectoryBuilderCard key={builder.id} builder={builder} />
              ))}
            </div>
          </>
        )}
      </section>

      {/* COMMUNITY CTAS — three participants */}
      <section className="border-t border-glass-border bg-foreground/[0.015]">
        <div className="mx-auto max-w-[1120px] px-6 py-16 md:px-8 md:py-20">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Three doors
          </p>
          <h2 className="mt-4 max-w-[28ch] text-[26px] font-semibold leading-[1.1] tracking-[-0.015em] text-foreground sm:text-[32px]">
            Join the Buffalo network.
          </h2>

          <div className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-glass-border bg-glass-border md:grid-cols-3">
            <Link
              href="/signup"
              className="group flex flex-col bg-background p-7 transition-colors hover:bg-glass-fill"
            >
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
                Student
              </p>
              <h3 className="mt-4 text-[18px] font-semibold leading-[1.2] tracking-[-0.005em] text-foreground">
                Publish your shipped work.
              </h3>
              <p className="mt-2 flex-1 text-[13.5px] leading-[1.55] text-foreground-secondary">
                Free, forever. Picked up by school + city pages automatically.
              </p>
              <span className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground transition-all group-hover:gap-2.5">
                Make yours →
              </span>
            </Link>
            <Link
              href="/mentors"
              className="group flex flex-col bg-background p-7 transition-colors hover:bg-glass-fill"
            >
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
                Mentor / Recruiter
              </p>
              <h3 className="mt-4 text-[18px] font-semibold leading-[1.2] tracking-[-0.005em] text-foreground">
                Vouch for someone in Buffalo.
              </h3>
              <p className="mt-2 flex-1 text-[13.5px] leading-[1.55] text-foreground-secondary">
                Faculty, hiring manager, teammate. Three short fields on the
                record.
              </p>
              <span className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground transition-all group-hover:gap-2.5">
                How vouches work →
              </span>
            </Link>
            <Link
              href="/discover/signup"
              className="group flex flex-col bg-background p-7 transition-colors hover:bg-glass-fill"
            >
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
                Org / Program
              </p>
              <h3 className="mt-4 text-[18px] font-semibold leading-[1.2] tracking-[-0.005em] text-foreground">
                Post a Buffalo program.
              </h3>
              <p className="mt-2 flex-1 text-[13.5px] leading-[1.55] text-foreground-secondary">
                Cohorts, internships, grants, residencies. Free to post, free
                for builders to find.
              </p>
              <span className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground transition-all group-hover:gap-2.5">
                Sign up →
              </span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

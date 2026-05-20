import type { Metadata } from "next";
import Link from "next/link";

import { DirectoryBuilderCard } from "../../_components/DirectoryBuilderCard";

import { searchBuildersForDiscovery } from "@/services/discoverySearchService";
import {
  BUFFALO_SCHOOL_LABELS,
  BUFFALO_SCHOOL_SLUGS,
} from "@/types/accelerator";

export const metadata: Metadata = {
  title: "Builders in Buffalo, NY - Buffalo Projects",
  description:
    "Builders in Buffalo, NY shipping software, research, food, design, civic, and creative work. Search by school under /at/[school].",
};

export default async function BuffaloRegionDirectoryPage() {
  const results = await searchBuildersForDiscovery({
    region: "wny",
    orgType: "recruiter",
    limit: 80,
  });

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-background">
      <section className="border-b border-glass-border">
        <div className="mx-auto max-w-[1120px] px-6 py-16 md:px-8 md:py-24">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Directory
          </p>
          <h1 className="mt-4 text-[56px] font-semibold leading-[1.02] tracking-[-0.025em] text-foreground md:text-[80px]">
            Buffalo, NY.
          </h1>
          <p className="mt-6 max-w-[640px] text-[16px] leading-[1.55] text-foreground-secondary md:text-[17px]">
            College builders across the city, shipping software, research,
            food, design, civic, and creative work. Searchable by school below,
            or rank by what they shipped over in Discover.
          </p>
          <div className="mt-8 flex flex-wrap gap-2 text-[13px]">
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

      <section className="mx-auto max-w-[1120px] px-6 py-12 md:px-8 md:py-16">
        {results.total === 0 ? (
          <div className="rounded-[24px] border border-glass-border bg-glass-fill p-8 text-[14px] text-foreground-secondary">
            No consenting builders in Buffalo, NY yet. As students publish
            proof pages and turn on discovery, they will appear here.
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
    </div>
  );
}

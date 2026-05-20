import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DirectoryBuilderCard } from "../../_components/DirectoryBuilderCard";

import { searchBuildersForDiscovery } from "@/services/discoverySearchService";
import {
  BUFFALO_SCHOOL_LABELS,
  BUFFALO_SCHOOL_SLUGS,
  isBuffaloSchool,
  type BuffaloSchool,
} from "@/types/accelerator";

interface SchoolPageProps {
  params: Promise<{ school: string }>;
}

export async function generateMetadata({
  params,
}: SchoolPageProps): Promise<Metadata> {
  const { school } = await params;
  if (!isBuffaloSchool(school)) {
    return { title: "Not found - Buffalo Projects" };
  }
  const label = BUFFALO_SCHOOL_LABELS[school];
  return {
    title: `${label} - Buffalo Projects`,
    description: `Builders at ${label} shipping real work in Buffalo, NY. Software, research, food, design, civic, and creative projects, with proof.`,
  };
}

export function generateStaticParams() {
  return BUFFALO_SCHOOL_SLUGS.map((school) => ({ school }));
}

export default async function SchoolDirectoryPage({ params }: SchoolPageProps) {
  const { school } = await params;
  if (!isBuffaloSchool(school)) {
    notFound();
  }
  const slug: BuffaloSchool = school;
  const label = BUFFALO_SCHOOL_LABELS[slug];

  const results = await searchBuildersForDiscovery({
    schoolSlug: slug,
    orgType: "recruiter",
    limit: 60,
  });

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-background">
      <section className="border-b border-glass-border">
        <div className="mx-auto max-w-[1120px] px-6 py-16 md:px-8 md:py-24">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Buffalo, NY
          </p>
          <h1 className="mt-4 text-balance text-[40px] font-semibold leading-[1.04] tracking-[-0.02em] text-foreground md:text-[56px]">
            {label}
          </h1>
          <p className="mt-5 max-w-[640px] text-[16px] leading-[1.55] text-foreground-secondary md:text-[17px]">
            Students at {label} shipping software, research, food, design,
            civic, and creative work. Public proof pages, ranked by what they
            actually shipped.
          </p>
          <div className="mt-8 flex flex-wrap gap-3 text-[13px]">
            <Link
              href="/in/buffalo"
              className="rounded-md border border-glass-border bg-glass-fill px-3 py-2 font-medium text-foreground-secondary transition-colors hover:border-glass-border-hover hover:text-foreground"
            >
              All builders in Buffalo, NY
            </Link>
            <Link
              href="/discover"
              className="rounded-md border border-glass-border bg-glass-fill px-3 py-2 font-medium text-foreground-secondary transition-colors hover:border-glass-border-hover hover:text-foreground"
            >
              Search by shipped work
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1120px] px-6 py-12 md:px-8 md:py-16">
        {results.total === 0 ? (
          <div className="rounded-[24px] border border-glass-border bg-glass-fill p-8 text-[14px] text-foreground-secondary">
            No consenting builders at {label} yet. As students publish proof
            pages and turn on discovery, they will appear here.
          </div>
        ) : (
          <>
            <p className="mb-4 text-[13px] text-foreground-secondary">
              {results.total} consenting builder
              {results.total === 1 ? "" : "s"}, ranked by proof density.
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

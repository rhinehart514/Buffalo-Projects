import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DirectoryBuilderCard } from "../../_components/DirectoryBuilderCard";

import { Button } from "@/components/ui-next";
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
    return { title: "Not found — Buffalo Projects" };
  }
  const label = BUFFALO_SCHOOL_LABELS[school];
  return {
    title: `${label} — Buffalo Projects`,
    description: `Students at ${label} shipping real work in Buffalo, NY. Software, research, food, design, civic, and creative projects — with proof. Free, agent-readable.`,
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
      {/* HERO */}
      <section className="border-b border-glass-border">
        <div className="mx-auto max-w-[1120px] px-6 py-16 md:px-8 md:py-24">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Community · Buffalo, NY
          </p>
          <h1 className="mt-4 text-balance text-[40px] font-semibold leading-[1.04] tracking-[-0.02em] text-foreground md:text-[56px]">
            {label}
          </h1>
          <p className="mt-5 max-w-[640px] text-[16px] leading-[1.55] text-foreground-secondary md:text-[17px]">
            Students at {label} shipping software, research, food, design,
            civic, and creative work. Public proof pages, ranked by what they
            actually shipped.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="md">
              <Link href={`/signup?school=${slug}`}>Publish here</Link>
            </Button>
            <Button asChild size="md" variant="secondary">
              <Link href="/in/buffalo">All Buffalo builders</Link>
            </Button>
            <Button asChild size="md" variant="ghost">
              <Link href="/mentors">Vouch for a student</Link>
            </Button>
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
            <h2 className="mt-3 max-w-[34ch] text-[24px] font-semibold leading-[1.15] tracking-[-0.01em] text-foreground md:text-[28px]">
              Be the first {label} student to publish.
            </h2>
            <p className="mt-3 max-w-[52ch] text-[14px] leading-[1.55] text-foreground-secondary">
              The first proof page from {label} sets the standard for the next
              100 students. Free, agent-readable, yours in three minutes.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="md">
                <Link href={`/signup?school=${slug}`}>Publish your work</Link>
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

      {/* COMMUNITY — three doors scoped to this school */}
      <section className="border-t border-glass-border bg-foreground/[0.015]">
        <div className="mx-auto max-w-[1120px] px-6 py-16 md:px-8 md:py-20">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Three doors
          </p>
          <h2 className="mt-4 max-w-[34ch] text-[26px] font-semibold leading-[1.1] tracking-[-0.015em] text-foreground sm:text-[32px]">
            Join the {label} community.
          </h2>

          <div className="mt-8 grid gap-px overflow-hidden rounded-2xl border border-glass-border bg-glass-border md:grid-cols-3">
            <Link
              href={`/signup?school=${slug}`}
              className="group flex flex-col bg-background p-7 transition-colors hover:bg-glass-fill"
            >
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
                Student
              </p>
              <h3 className="mt-4 text-[18px] font-semibold leading-[1.2] tracking-[-0.005em] text-foreground">
                Publish your shipped work.
              </h3>
              <p className="mt-2 flex-1 text-[13.5px] leading-[1.55] text-foreground-secondary">
                Free, forever. Appears on the {label} page automatically.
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
                Mentor / Faculty
              </p>
              <h3 className="mt-4 text-[18px] font-semibold leading-[1.2] tracking-[-0.005em] text-foreground">
                Vouch for a {label} student.
              </h3>
              <p className="mt-2 flex-1 text-[13.5px] leading-[1.55] text-foreground-secondary">
                Faculty, advisor, hiring manager, teammate. On the record.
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
                Org / Recruiter
              </p>
              <h3 className="mt-4 text-[18px] font-semibold leading-[1.2] tracking-[-0.005em] text-foreground">
                Find {label} talent.
              </h3>
              <p className="mt-2 flex-1 text-[13.5px] leading-[1.55] text-foreground-secondary">
                Search by shipped work. Post programs and internships. Free.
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

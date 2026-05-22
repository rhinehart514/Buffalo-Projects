import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DirectoryBuilderCard } from "../../_components/DirectoryBuilderCard";

import {
  Button,
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardMeta,
  CardTitle,
} from "@/components/ui-next";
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
      <section className="border-b border-border">
        <div className="mx-auto max-w-[1120px] px-6 py-16 md:px-8 md:py-24">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Community · Buffalo, NY
          </p>
          <h1 className="mt-4 text-balance text-[40px] font-semibold leading-[1.04] tracking-normal text-foreground md:text-[56px]">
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
          <Card variant="evidence" padding="xl">
            <CardHeader>
              <CardMeta>Be the first</CardMeta>
              <CardTitle
                as="h2"
                className="max-w-[34ch] text-[24px] md:text-[28px]"
              >
                Be the first {label} student to publish.
              </CardTitle>
              <CardDescription className="max-w-[52ch]">
                The first proof page from {label} sets the standard for the next
                100 students. Free, agent-readable, yours in three minutes.
              </CardDescription>
            </CardHeader>
            <CardFooter>
              <Button asChild size="md">
                <Link href={`/signup?school=${slug}`}>Publish your work</Link>
              </Button>
              <Button asChild size="md" variant="ghost">
                <Link href="/example">See an example</Link>
              </Button>
            </CardFooter>
          </Card>
        ) : (
          <>
            <p className="mb-4 text-[13px] text-foreground-secondary">
              {results.total} consenting builder
              {results.total === 1 ? "" : "s"}, ranked by proof density.
            </p>
            <div className="flex flex-col gap-4">
              {results.builders.map((builder) => (
                <DirectoryBuilderCard key={builder.id} builder={builder} />
              ))}
            </div>
          </>
        )}
      </section>

      {/* COMMUNITY — three doors scoped to this school */}
      <section className="border-t border-border bg-muted/45">
        <div className="mx-auto max-w-[1120px] px-6 py-16 md:px-8 md:py-20">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Three doors
          </p>
          <h2 className="mt-4 max-w-[34ch] text-[26px] font-semibold leading-[1.1] tracking-normal text-foreground sm:text-[32px]">
            Join the {label} community.
          </h2>

          <div className="mt-8 grid gap-3 md:grid-cols-3">
            <Link
              href={`/signup?school=${slug}`}
              className="group block no-underline"
            >
              <Card
                variant="interactive"
                padding="lg"
                className="flex h-full flex-col"
              >
                <CardHeader>
                  <CardMeta>Student</CardMeta>
                  <CardTitle as="h3" className="text-[18px]">
                    Publish your shipped work.
                  </CardTitle>
                  <CardDescription className="text-[13.5px]">
                    Free, forever. Appears on the {label} page automatically.
                  </CardDescription>
                </CardHeader>
                <CardFooter className="mt-auto">
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground transition-all group-hover:gap-2.5">
                    Make yours →
                  </span>
                </CardFooter>
              </Card>
            </Link>
            <Link href="/mentors" className="group block no-underline">
              <Card
                variant="interactive"
                padding="lg"
                className="flex h-full flex-col"
              >
                <CardHeader>
                  <CardMeta>Mentor / Faculty</CardMeta>
                  <CardTitle as="h3" className="text-[18px]">
                    Vouch for a {label} student.
                  </CardTitle>
                  <CardDescription className="text-[13.5px]">
                    Faculty, advisor, hiring manager, teammate. On the record.
                  </CardDescription>
                </CardHeader>
                <CardFooter className="mt-auto">
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground transition-all group-hover:gap-2.5">
                    How vouches work →
                  </span>
                </CardFooter>
              </Card>
            </Link>
            <Link href="/discover/signup" className="group block no-underline">
              <Card
                variant="interactive"
                padding="lg"
                className="flex h-full flex-col"
              >
                <CardHeader>
                  <CardMeta>Org / Recruiter</CardMeta>
                  <CardTitle as="h3" className="text-[18px]">
                    Find {label} talent.
                  </CardTitle>
                  <CardDescription className="text-[13.5px]">
                    Search by shipped work. Post programs and internships. Free.
                  </CardDescription>
                </CardHeader>
                <CardFooter className="mt-auto">
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground transition-all group-hover:gap-2.5">
                    Sign up →
                  </span>
                </CardFooter>
              </Card>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

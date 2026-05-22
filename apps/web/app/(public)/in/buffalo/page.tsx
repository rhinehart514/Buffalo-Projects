import type { Metadata } from "next";
import Link from "next/link";

import { DirectoryBuilderCard } from "../../_components/DirectoryBuilderCard";

import {
  Badge,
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
      <section className="border-b border-border">
        <div className="mx-auto max-w-[1120px] px-6 py-16 md:px-8 md:py-24">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Community · Buffalo, NY
          </p>
          <h1 className="mt-4 text-[56px] font-semibold leading-[1.02] tracking-normal text-foreground md:text-[80px]">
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
                <Badge
                  key={slug}
                  asChild
                  variant="secondary"
                  appearance="light"
                  size="lg"
                >
                  <Link href={`/at/${slug}`}>
                    {BUFFALO_SCHOOL_LABELS[slug]}
                  </Link>
                </Badge>
              ),
            )}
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
                className="max-w-[28ch] text-[24px] md:text-[28px]"
              >
                Be the first builder in Buffalo to publish.
              </CardTitle>
              <CardDescription className="max-w-[52ch]">
                Buffalo Projects is new. The first proof page from each city
                sets the standard for the next 100. Free, agent-readable, yours
                in three minutes.
              </CardDescription>
            </CardHeader>
            <CardFooter>
              <Button asChild size="md">
                <Link href="/signup">Publish your work</Link>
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
              {results.total === 1 ? "" : "s"} in Buffalo, NY, ranked by proof
              density.
            </p>
            <div className="flex flex-col gap-4">
              {results.builders.map((builder) => (
                <DirectoryBuilderCard key={builder.id} builder={builder} />
              ))}
            </div>
          </>
        )}
      </section>

      {/* COMMUNITY CTAS — three participants */}
      <section className="border-t border-border bg-muted/45">
        <div className="mx-auto max-w-[1120px] px-6 py-16 md:px-8 md:py-20">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Three doors
          </p>
          <h2 className="mt-4 max-w-[28ch] text-[26px] font-semibold leading-[1.1] tracking-normal text-foreground sm:text-[32px]">
            Join the Buffalo network.
          </h2>

          <div className="mt-8 grid gap-3 md:grid-cols-3">
            <Link href="/signup" className="group block no-underline">
              <Card
                variant="interactive"
                className="flex h-full flex-col"
                padding="lg"
              >
                <CardHeader>
                  <CardMeta>Student</CardMeta>
                  <CardTitle as="h3" className="text-[18px]">
                    Publish your shipped work.
                  </CardTitle>
                  <CardDescription className="text-[13.5px]">
                    Free, forever. Picked up by school + city pages
                    automatically.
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
                className="flex h-full flex-col"
                padding="lg"
              >
                <CardHeader>
                  <CardMeta>Mentor / Recruiter</CardMeta>
                  <CardTitle as="h3" className="text-[18px]">
                    Vouch for someone in Buffalo.
                  </CardTitle>
                  <CardDescription className="text-[13.5px]">
                    Faculty, hiring manager, teammate. Three short fields on the
                    record.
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
                className="flex h-full flex-col"
                padding="lg"
              >
                <CardHeader>
                  <CardMeta>Org / Program</CardMeta>
                  <CardTitle as="h3" className="text-[18px]">
                    Post a Buffalo program.
                  </CardTitle>
                  <CardDescription className="text-[13.5px]">
                    Cohorts, internships, grants, residencies. Free to post,
                    free for builders to find.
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

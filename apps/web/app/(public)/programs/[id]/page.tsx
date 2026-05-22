import { ArrowLeft, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge, Button } from "@/components/ui-next";
import { labelForSource } from "@/services/programParserService";
import { getProgram } from "@/services/programService";
import { PROGRAM_CATEGORY_LABELS } from "@/types/program";

export const revalidate = 60;

const SITE_URL = "https://buffaloprojects.com";

interface ProgramDetailProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: ProgramDetailProps): Promise<Metadata> {
  const { id } = await params;
  const program = await getProgram(id).catch(() => null);
  if (!program) {
    return { title: "Not found — Buffalo Projects" };
  }
  const desc =
    program.summary ||
    `${PROGRAM_CATEGORY_LABELS[program.category]} on ${labelForSource(program.source)}.`;
  return {
    title: `${program.title} — Buffalo Projects`,
    description: desc.slice(0, 200),
    openGraph: {
      title: program.title,
      description: desc.slice(0, 200),
      url: `${SITE_URL}/programs/${program.id}`,
      images: program.imageUrl ? [program.imageUrl] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: program.title,
      description: desc.slice(0, 200),
    },
    alternates: {
      canonical: `${SITE_URL}/programs/${program.id}`,
      types: {
        "application/json": `${SITE_URL}/api/programs/${program.id}`,
      },
    },
  };
}

function formatDateRange(startAt?: string, endAt?: string): string | null {
  if (!startAt) {
    return null;
  }
  const start = new Date(startAt);
  if (Number.isNaN(start.getTime())) {
    return null;
  }
  const fmt = (d: Date) =>
    d.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  if (!endAt) {
    return fmt(start);
  }
  const end = new Date(endAt);
  if (Number.isNaN(end.getTime())) {
    return fmt(start);
  }
  return `${fmt(start)} – ${fmt(end)}`;
}

export default async function ProgramDetailPage({
  params,
}: ProgramDetailProps) {
  const { id } = await params;
  const program = await getProgram(id);
  if (!program) {
    notFound();
  }

  const dateLabel = formatDateRange(program.startAt, program.endAt);
  const sourceLabel = labelForSource(program.source);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: program.title,
    description: program.summary || undefined,
    url: `${SITE_URL}/programs/${program.id}`,
    image: program.imageUrl || undefined,
    startDate: program.startAt || undefined,
    endDate: program.endAt || undefined,
    location: program.location
      ? { "@type": "Place", name: program.location }
      : undefined,
    organizer: program.host
      ? { "@type": "Organization", name: program.host }
      : undefined,
    keywords: program.tags?.join(", "),
  };

  return (
    <div className="bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="mx-auto max-w-[1000px] px-6 pb-20 pt-20 md:px-10 md:pt-24">
        {/* Breadcrumb */}
        <Button asChild variant="link" size="sm">
          <Link href="/programs">
            <ArrowLeft />
            Programs
          </Link>
        </Button>

        {/* META row */}
        <div className="mt-8 flex flex-wrap items-center gap-2">
          <Badge variant="secondary" appearance="light" size="sm">
            {PROGRAM_CATEGORY_LABELS[program.category]}
          </Badge>
          <Badge variant="outline" appearance="ghost" size="sm">
            {sourceLabel}
          </Badge>
          {dateLabel ? (
            <Badge variant="outline" appearance="ghost" size="sm">
              {dateLabel}
            </Badge>
          ) : null}
          {program.location ? (
            <Badge variant="outline" appearance="ghost" size="sm">
              {program.location}
            </Badge>
          ) : null}
        </div>

        {/* Title */}
        <h1 className="mt-5 text-balance text-[36px] font-semibold leading-[1.04] tracking-normal text-foreground sm:text-[48px] md:text-[56px]">
          {program.title}
        </h1>

        {/* Host + Posted-by */}
        <div className="mt-4 flex flex-wrap items-center gap-3 text-[13px] text-foreground-secondary">
          {program.host ? <span>by {program.host}</span> : null}
          {program.postedByHandle ? (
            <span>
              posted by{" "}
              <Link
                href={`/b/${program.postedByHandle}`}
                className="font-mono underline-offset-2 hover:underline"
              >
                @{program.postedByHandle}
              </Link>
            </span>
          ) : null}
          {program.extractedBy === "ai" ? (
            <Badge
              title={`AI-extracted${program.confidence ? ` (confidence ${Math.round(program.confidence * 100)}%)` : ""}`}
              variant="secondary"
              appearance="light"
              size="xs"
            >
              AI extracted
            </Badge>
          ) : null}
        </div>

        {/* Summary */}
        {program.summary ? (
          <p className="mt-8 max-w-[68ch] text-[16px] leading-[1.65] text-foreground/85 md:text-[17px]">
            {program.summary}
          </p>
        ) : null}

        {/* CTA */}
        <div className="mt-10 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <a href={program.url} target="_blank" rel="noopener noreferrer">
              Open on {sourceLabel}
              <ExternalLink />
            </a>
          </Button>
          <Button asChild size="lg" variant="secondary">
            <Link href={`/api/programs/${program.id}`} prefetch={false}>
              JSON
            </Link>
          </Button>
        </div>

        {/* Tags */}
        {program.tags && program.tags.length > 0 ? (
          <div className="mt-10 flex flex-wrap gap-2">
            {program.tags.map((t) => (
              <Badge key={t} variant="secondary" appearance="light">
                {t}
              </Badge>
            ))}
          </div>
        ) : null}

        {/* Footer */}
        <div className="mt-16 border-t border-border pt-8 text-[12px] text-foreground-tertiary">
          Posted{" "}
          {new Date(program.createdAt).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}{" "}
          · This page is{" "}
          <Link
            href="/agents"
            className="underline underline-offset-2 hover:text-foreground"
          >
            agent-readable
          </Link>
          .
        </div>
      </div>
    </div>
  );
}

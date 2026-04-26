import {
  IconBriefcase,
  IconCalendarEvent,
  IconCash,
  IconChevronLeft,
  IconExternalLink,
  IconFlame,
  IconTrophy,
  IconUsers,
  IconWorld,
} from "@tabler/icons-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getOpportunity } from "@/services/acceleratorService";
import { getSiteUrl } from "@/utils/env";

interface Props {
  params: Promise<{ id: string }>;
}

const TYPE_CONFIG: Record<
  string,
  { label: string; icon: typeof IconBriefcase; color: string }
> = {
  job: {
    label: "Job",
    icon: IconBriefcase,
    color: "border-blue-500/20 bg-blue-500/10 text-blue-400",
  },
  internship: {
    label: "Internship",
    icon: IconBriefcase,
    color: "border-cyan-500/20 bg-cyan-500/10 text-cyan-400",
  },
  grant: {
    label: "Grant",
    icon: IconCash,
    color: "border-emerald-500/20 bg-emerald-500/10 text-emerald-400",
  },
  mentorship: {
    label: "Mentorship",
    icon: IconUsers,
    color: "border-violet-500/20 bg-violet-500/10 text-violet-400",
  },
  event: {
    label: "Event",
    icon: IconCalendarEvent,
    color: "border-amber-500/20 bg-amber-500/10 text-amber-400",
  },
  resource: {
    label: "Resource",
    icon: IconWorld,
    color: "border-rose-500/20 bg-rose-500/10 text-rose-400",
  },
  collaboration: {
    label: "Collaboration",
    icon: IconUsers,
    color: "border-pink-500/20 bg-pink-500/10 text-pink-400",
  },
  competition: {
    label: "Competition",
    icon: IconTrophy,
    color: "border-orange-500/20 bg-orange-500/10 text-orange-400",
  },
};

function formatDeadline(dateStr: string): { text: string; urgent: boolean } {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) {
    return { text: dateStr, urgent: false };
  }
  const now = new Date();
  const diff = d.getTime() - now.getTime();
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24));

  if (days < 0) {
    return { text: "Deadline passed", urgent: false };
  }
  if (days === 0) {
    return { text: "Due today", urgent: true };
  }
  if (days === 1) {
    return { text: "Due tomorrow", urgent: true };
  }
  if (days <= 3) {
    return { text: `${days} days left`, urgent: true };
  }
  if (days <= 7) {
    return { text: `${days} days left`, urgent: false };
  }
  return {
    text: d.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    }),
    urgent: false,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const opportunity = await getOpportunity(id);

  if (!opportunity) {
    return { title: "Opportunity Not Found — Buffalo" };
  }

  const description =
    opportunity.description.slice(0, 160) +
    (opportunity.description.length > 160 ? "..." : "");
  const siteUrl = getSiteUrl();

  return {
    title: `${opportunity.title} at ${opportunity.organization} — Buffalo`,
    description,
    openGraph: {
      title: `${opportunity.title} — ${opportunity.organization}`,
      description,
      url: `${siteUrl}/opportunities/${id}`,
    },
    twitter: {
      card: "summary",
      title: `${opportunity.title} — ${opportunity.organization}`,
      description,
    },
  };
}

export default async function OpportunityDetailPage({ params }: Props) {
  const { id } = await params;
  const opportunity = await getOpportunity(id);

  if (!opportunity) {
    notFound();
  }

  const config = TYPE_CONFIG[opportunity.type] ?? {
    label: opportunity.type,
    icon: IconWorld,
    color: "border-border bg-input text-muted-foreground",
  };
  const Icon = config.icon;

  const deadline = opportunity.deadline
    ? formatDeadline(opportunity.deadline)
    : null;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: opportunity.title,
    description: opportunity.description,
    hiringOrganization: {
      "@type": "Organization",
      name: opportunity.organization,
    },
    ...(opportunity.deadline && {
      validThrough: new Date(opportunity.deadline).toISOString(),
    }),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="px-6 md:px-12 lg:px-20 py-16 md:py-24 max-w-3xl space-y-8">
        {/* Back link */}
        <Link
          href="/opportunities"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <IconChevronLeft size={16} stroke={1.5} />
          All opportunities
        </Link>

        {/* Main card */}
        <div className="rounded-xl border border-border bg-card p-8 space-y-6">
          {/* Header row: type badge + deadline */}
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium uppercase tracking-wider ${config.color}`}
            >
              <Icon size={14} stroke={1.5} />
              {config.label}
            </span>

            {deadline && (
              <span
                className={`inline-flex items-center gap-1.5 text-sm font-medium ${
                  deadline.urgent ? "text-amber-400" : "text-muted-foreground"
                }`}
              >
                {deadline.urgent && <IconFlame size={14} stroke={1.5} />}
                {deadline.text}
              </span>
            )}
          </div>

          {/* Title + org */}
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold text-foreground leading-tight">
              {opportunity.featured && (
                <span className="text-primary mr-2" aria-label="Featured">
                  *
                </span>
              )}
              {opportunity.title}
            </h1>
            <p className="text-base text-muted-foreground">
              {opportunity.organization}
            </p>
          </div>

          {/* Description */}
          <div className="prose prose-invert prose-sm max-w-none">
            <p className="text-sm text-muted-foreground/90 leading-relaxed whitespace-pre-wrap">
              {opportunity.description}
            </p>
          </div>

          {/* Tags */}
          {opportunity.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2">
              {opportunity.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-border bg-input/50 px-3 py-1 text-xs text-muted-foreground"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* CTA */}
          {opportunity.link && (
            <div className="pt-4 border-t border-border">
              <a
                href={opportunity.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-foreground px-6 py-3 text-sm font-medium text-background transition-all hover:brightness-90"
              >
                Apply now
                <IconExternalLink size={16} stroke={1.5} />
              </a>
            </div>
          )}
        </div>

        {/* Back to board CTA */}
        <div className="rounded-xl border border-dashed border-border bg-card/50 p-6 text-center space-y-2">
          <p className="text-sm text-muted-foreground">
            Looking for more opportunities?
          </p>
          <Link
            href="/opportunities"
            className="inline-block text-sm font-medium text-primary hover:text-primary/80 transition-colors"
          >
            Browse all opportunities &rarr;
          </Link>
        </div>
      </div>
    </>
  );
}

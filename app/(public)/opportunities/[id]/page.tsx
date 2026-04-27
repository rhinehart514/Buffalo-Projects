import {
  Bookmark,
  Briefcase,
  ChevronRight,
  Clock,
  ExternalLink,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ApplyPanel } from "./ApplyPanel";

import {
  getOpportunity,
  listOpportunities,
} from "@/services/acceleratorService";
import { getSiteUrl } from "@/utils/env";

interface Props {
  params: Promise<{ id: string }>;
}

const TYPE_LABEL: Record<string, string> = {
  job: "Job",
  internship: "Internship",
  grant: "Grant",
  mentorship: "Mentorship",
  event: "Event",
  resource: "Resource",
  collaboration: "Collaboration",
};

function formatDeadline(dateStr: string): {
  text: string;
  short: string;
  urgent: boolean;
  passed: boolean;
} {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) {
    return { text: dateStr, short: dateStr, urgent: false, passed: false };
  }
  const days = Math.ceil((d.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  const fullDate = d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  if (days < 0) {
    return {
      text: `Closed · ${fullDate}`,
      short: "Closed",
      urgent: false,
      passed: true,
    };
  }
  if (days === 0) {
    return {
      text: "Closes today",
      short: "Today",
      urgent: true,
      passed: false,
    };
  }
  if (days === 1) {
    return {
      text: "Closes tomorrow",
      short: "Tomorrow",
      urgent: true,
      passed: false,
    };
  }
  return {
    text: `Closes ${fullDate}`,
    short: `${days} days left`,
    urgent: days <= 14,
    passed: false,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const opportunity = await getOpportunity(id);
  if (!opportunity) {
    return { title: "Opportunity not found · Buffalo Projects" };
  }
  const description =
    opportunity.description.slice(0, 160) +
    (opportunity.description.length > 160 ? "..." : "");
  const siteUrl = getSiteUrl();
  return {
    title: `${opportunity.title} at ${opportunity.organization} · Buffalo Projects`,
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
    return <NotFoundCard />;
  }

  const deadline = opportunity.deadline
    ? formatDeadline(opportunity.deadline)
    : null;

  const all = await listOpportunities(true);
  const related = all
    .filter(
      (o) =>
        o.id !== opportunity.id &&
        (o.type === opportunity.type ||
          o.tags.some((t) => opportunity.tags.includes(t))),
    )
    .slice(0, 3);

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

      <main className="relative px-5 py-12 md:px-8 md:py-16 lg:px-10">
        {/* Ambient blue glow behind title */}
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-0 h-[500px] w-[500px] -translate-x-1/2 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(59,130,246,0.09) 0%, transparent 70%)",
            opacity: 0.35,
          }}
        />

        <div className="relative mx-auto grid max-w-[1200px] grid-cols-1 gap-8 lg:grid-cols-[2fr_1fr]">
          {/* LEFT */}
          <div>
            {/* Breadcrumb */}
            <nav
              aria-label="Breadcrumb"
              className="mb-4 flex items-center gap-1 text-[12px] text-[#5C6078]"
            >
              <Link
                href="/opportunities"
                className="transition-colors hover:text-[#EAEDF3]"
              >
                Opportunities
              </Link>
              <ChevronRight size={12} strokeWidth={1.5} aria-hidden />
              <span className="truncate text-[#8B8FA5]">
                {opportunity.title}
              </span>
            </nav>

            {/* Header */}
            <div className="mb-8">
              <span
                className="inline-flex items-center rounded-full px-2 py-0.5 font-sans text-[11px] font-medium uppercase"
                style={{
                  letterSpacing: "0.5px",
                  background: "rgba(255,255,255,0.02)",
                  border: "1px solid rgba(255,255,255,0.032)",
                  color: "#8B8FA5",
                }}
              >
                {TYPE_LABEL[opportunity.type] ?? opportunity.type}
              </span>
              <h1 className="mt-2 font-sans text-[28px] font-bold leading-tight tracking-tight text-[#EAEDF3]">
                {opportunity.title}
              </h1>
              <p className="mt-2 text-[16px] font-medium text-[#EAEDF3]">
                {opportunity.organization}
              </p>
              {opportunity.tags.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {opportunity.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full px-2 py-0.5 text-[12px] font-medium"
                      style={{
                        background: "rgba(255,255,255,0.02)",
                        border: "1px solid rgba(255,255,255,0.032)",
                        color: "#8B8FA5",
                      }}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* About card */}
            <section
              className="rounded-[20px] p-6"
              style={{
                background: "rgba(255,255,255,0.024)",
                border: "1px solid rgba(255,255,255,0.063)",
                backdropFilter: "blur(56px)",
                WebkitBackdropFilter: "blur(56px)",
                boxShadow:
                  "0 8px 40px rgba(0,0,0,0.1), inset 0 1px 0 rgba(255,255,255,0.03)",
              }}
            >
              <h2 className="font-sans text-[16px] font-semibold text-[#EAEDF3]">
                About this opportunity
              </h2>
              <p className="mt-3 whitespace-pre-wrap text-[14px] leading-relaxed text-[#8B8FA5]">
                {opportunity.description}
              </p>
            </section>

            {/* Related */}
            {related.length > 0 && (
              <section className="mt-10">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-sans text-[16px] font-semibold text-[#EAEDF3]">
                    More opportunities
                  </h2>
                  <Link
                    href="/opportunities"
                    className="text-[13px] font-medium text-[#3B82F6]/80 transition-colors hover:text-[#3B82F6]"
                  >
                    Browse all
                  </Link>
                </div>
                <div className="space-y-2">
                  {related.map((r) => {
                    const rd = r.deadline ? formatDeadline(r.deadline) : null;
                    return (
                      <Link
                        key={r.id}
                        href={`/opportunities/${r.id}`}
                        className="group flex items-center gap-3 rounded-[14px] px-4 py-3 transition-colors"
                        style={{
                          background: "rgba(255,255,255,0.02)",
                          border: "1px solid rgba(255,255,255,0.032)",
                        }}
                      >
                        <span
                          className="rounded-full px-2 py-0.5 font-sans text-[11px] font-medium uppercase"
                          style={{
                            letterSpacing: "0.5px",
                            background: "rgba(255,255,255,0.02)",
                            border: "1px solid rgba(255,255,255,0.032)",
                            color: "#8B8FA5",
                          }}
                        >
                          {TYPE_LABEL[r.type] ?? r.type}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-sans text-[14px] font-medium text-[#EAEDF3]">
                            {r.title}
                          </p>
                          <p className="truncate text-[13px] text-[#8B8FA5]">
                            {r.organization}
                          </p>
                        </div>
                        {rd && (
                          <span
                            className="shrink-0 text-[12px] font-medium"
                            style={{
                              color: rd.urgent ? "#F59E0B" : "#5C6078",
                            }}
                          >
                            {rd.short}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}
          </div>

          {/* RIGHT — sticky apply panel */}
          <aside
            aria-label="Apply to this opportunity"
            className="lg:sticky lg:top-8 lg:self-start"
          >
            <div
              className="rounded-[20px] p-6"
              style={{
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(59,130,246,0.094)",
                backdropFilter: "blur(56px)",
                WebkitBackdropFilter: "blur(56px)",
                boxShadow:
                  "0 8px 40px rgba(59,130,246,0.05), inset 0 1px 0 rgba(59,130,246,0.06)",
              }}
            >
              {deadline && (
                <div className="mb-5">
                  <div className="flex items-center gap-2">
                    <Clock
                      size={16}
                      strokeWidth={1.5}
                      className={
                        deadline.urgent ? "text-[#F59E0B]" : "text-[#8B8FA5]"
                      }
                      aria-hidden
                    />
                    <p className="font-sans text-[14px] font-semibold text-[#EAEDF3]">
                      {deadline.text}
                    </p>
                  </div>
                  <p
                    className="mt-1 text-[13px]"
                    style={{
                      color: deadline.urgent ? "#F59E0B" : "#8B8FA5",
                    }}
                  >
                    {deadline.short}
                  </p>
                </div>
              )}

              {/* Metadata: type only — type is the only structured field
                  available without inventing data. */}
              <div
                className="mb-5 flex items-center gap-2 rounded-[14px] px-3 py-2.5"
                style={{
                  background: "rgba(255,255,255,0.02)",
                  border: "1px solid rgba(255,255,255,0.032)",
                }}
              >
                <Briefcase
                  size={14}
                  strokeWidth={1.5}
                  className="text-[#8B8FA5]"
                  aria-hidden
                />
                <span className="text-[13px] text-[#8B8FA5]">
                  {TYPE_LABEL[opportunity.type] ?? opportunity.type}
                </span>
              </div>

              <ApplyPanel
                id={opportunity.id}
                link={opportunity.link}
                disabled={deadline?.passed}
              />

              <div className="mt-3 grid grid-cols-2 gap-2">
                <ApplyPanel.SaveButton id={opportunity.id} />
                <ApplyPanel.ShareButton
                  title={opportunity.title}
                  org={opportunity.organization}
                />
              </div>
            </div>
          </aside>
        </div>
      </main>
    </>
  );
}

function NotFoundCard() {
  return (
    <main className="relative flex min-h-[60vh] items-center justify-center px-5 py-16">
      <div
        className="w-full max-w-[440px] rounded-[20px] p-8 text-center"
        style={{
          background: "rgba(255,255,255,0.024)",
          border: "1px solid rgba(255,255,255,0.063)",
          backdropFilter: "blur(56px)",
          WebkitBackdropFilter: "blur(56px)",
        }}
      >
        <ExternalLink
          size={20}
          strokeWidth={1.5}
          className="mx-auto text-[#E85D5D]"
          aria-hidden
        />
        <h1 className="mt-3 font-sans text-[16px] font-semibold text-[#EAEDF3]">
          Couldn&rsquo;t load this opportunity
        </h1>
        <p className="mt-1 text-[14px] text-[#8B8FA5]">
          It may have been removed or the link is broken.
        </p>
        <Link
          href="/opportunities"
          className="mt-5 inline-flex h-10 items-center justify-center rounded-xl px-4 font-sans text-[13px] font-medium text-[#8B8FA5] transition-colors hover:text-[#EAEDF3]"
          style={{ border: "1px solid rgba(255,255,255,0.04)" }}
        >
          <Bookmark size={14} strokeWidth={1.5} className="mr-2" aria-hidden />
          Back to opportunities
        </Link>
      </div>
    </main>
  );
}

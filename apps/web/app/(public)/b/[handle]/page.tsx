import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { GitHubActivity } from "./components/GitHubActivity";
import { LanguageBar } from "./components/LanguageBar";
import { ProjectGrid } from "./components/ProjectGrid";
import { ProofPageIdentity } from "./components/ProofPageIdentity";
import { ProofPageJourney } from "./components/ProofPageJourney";
import { TopRepos } from "./components/TopRepos";
import EvaluatorBanner from "./EvaluatorBanner";
import { OwnerOnlyEmptyState } from "./OwnerOnlyEmptyState";
import { OwnerToolbar } from "./OwnerToolbar";
import { QRButton } from "./QRButton";
import { ScrollReveal } from "./ScrollReveal";
import { ShareButton } from "./ShareButton";
import { ViewTracker } from "./ViewTracker";

import { PROOF_PAGE_SECTIONS } from "@/constants/proofPageSections";
import type { ProofPageSection } from "@/constants/proofPageSections";
import { filterGithubStatsToVisibleProjects } from "@/lib/publicGithubStats";
import {
  getBuilderByHandle,
  getBuilderProjects,
  getMilestones as getLegacyMilestones,
  getVouchesForBuilder,
} from "@/services/acceleratorService";
import { getMilestones as getNewMilestones } from "@/services/milestoneService";
import { getWorkEntries } from "@/services/workEntryService";
import type { Milestone, WorkEntry } from "@/types/accelerator";
import { getSiteUrl } from "@/utils/env";

interface Props {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ token?: string }>;
}

function serializeValue(value: unknown): unknown {
  if (value instanceof Date) {
    return value.toISOString();
  }

  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof (value as { toDate?: unknown }).toDate === "function"
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }

  if (Array.isArray(value)) {
    return value.map((item) => serializeValue(item));
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, nested]) => [
        key,
        serializeValue(nested),
      ]),
    );
  }

  return value;
}

function isProjectVisible(
  project: Awaited<ReturnType<typeof getBuilderProjects>>[number],
  token?: string,
) {
  if (project.privacy === "public") {
    return true;
  }
  return Boolean(token && project.shareToken === token);
}

function hasVisibleProjectScope(
  projectId: string | undefined,
  visibleProjectIds: Set<string>,
) {
  return !projectId || visibleProjectIds.has(projectId);
}

function toSerializable<T>(value: T): T {
  return serializeValue(value) as T;
}

function isProfileShareToken(builder: PublicBuilder, token?: string) {
  return Boolean(
    token && builder.privacy === "link" && builder.shareToken === token,
  );
}

function getProfileUrl(siteUrl: string, handle: string, includeToken?: string) {
  return `${siteUrl}/b/${handle}${
    includeToken ? `?token=${encodeURIComponent(includeToken)}` : ""
  }`;
}

function getProfileJsonUrl(
  siteUrl: string,
  handle: string,
  includeToken?: string,
) {
  return `${siteUrl}/b/${handle}/json${
    includeToken ? `?token=${encodeURIComponent(includeToken)}` : ""
  }`;
}

function toPublicClientBuilder(builder: PublicBuilder): PublicBuilder {
  const {
    email: _email,
    shareToken: _shareToken,
    ...safeBuilder
  } = builder as PublicBuilder & {
    email?: string;
    shareToken?: string;
  };

  return toSerializable(safeBuilder) as PublicBuilder;
}

function toPublicClientProjects(projects: PublicProject[]): PublicProject[] {
  return toSerializable(
    projects.map((project) => {
      const { shareToken: _shareToken, ...safeProject } =
        project as PublicProject & { shareToken?: string };
      return safeProject;
    }),
  ) as PublicProject[];
}

function toPublicClientVouches(vouches: PublicVouch[]): PublicVouch[] {
  return toSerializable(
    vouches.map((vouch) => {
      const { token: _token, ...safeVouch } = vouch as PublicVouch & {
        token?: string;
      };
      return safeVouch;
    }),
  ) as PublicVouch[];
}

async function withPublicLookupTimeout<T>(
  promise: Promise<T>,
  timeoutMs = 5000,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error("Public builder lookup timed out"));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

/**
 * Builder-mode ghost CTAs shown only to the page owner when a section
 * has no content. External viewers see empty sections collapse entirely.
 */
const SECTION_EMPTY_COPY: Partial<
  Record<ProofPageSection, { message: string; actionLabel: string }>
> = {
  projects: {
    message: "No projects yet.",
    actionLabel: "Add a project",
  },
  vouches: {
    message: "Your first vouch goes here.",
    actionLabel: "Share your vouch link",
  },
  metrics: {
    message: "No impact metrics yet.",
    actionLabel: "Add impact metrics",
  },
  "github-activity": {
    message: "No recent activity yet.",
    actionLabel: "Add evidence",
  },
};

type PublicBuilder = NonNullable<
  Awaited<ReturnType<typeof getBuilderByHandle>>
>;
type PublicProject = Awaited<ReturnType<typeof getBuilderProjects>>[number];
type PublicVouch = Awaited<ReturnType<typeof getVouchesForBuilder>>[number];

function getContactLink(builder: PublicBuilder) {
  const links = builder.socialLinks;
  if (links?.linkedin) {
    return { href: links.linkedin, label: "Contact on LinkedIn" };
  }
  if (links?.website) {
    return { href: links.website, label: "Contact / collaborate" };
  }
  if (links?.github) {
    return { href: links.github, label: "View GitHub" };
  }
  if (links?.twitter) {
    return { href: links.twitter, label: "Contact on X" };
  }
  if (builder.projectUrl) {
    return { href: builder.projectUrl, label: "Open live work" };
  }
  return null;
}

function getProofHighlights({
  builder,
  projects,
  workEntries,
  vouches,
  milestones,
}: {
  builder: PublicBuilder;
  projects: PublicProject[];
  workEntries: WorkEntry[];
  vouches: PublicVouch[];
  milestones: Milestone[];
}) {
  const highlights: Array<{ value: string; label: string; detail: string }> =
    [];
  const githubCommits =
    builder.githubStats?.recentCommits?.length ??
    builder.githubStats?.commitActivity?.reduce(
      (sum, count) => sum + count,
      0,
    ) ??
    0;
  const githubReleases = builder.githubStats?.releases?.length ?? 0;
  const evidenceEvents = workEntries.length + milestones.length;

  if (projects.length > 0) {
    highlights.push({
      value: projects.length.toString(),
      label: "Inspectable project",
      detail:
        "Live links, repos, screenshots, and project notes in one project trail.",
    });
  }

  if (evidenceEvents > 0) {
    highlights.push({
      value: evidenceEvents.toString(),
      label: "Dated evidence",
      detail: "Work logs and milestones show when progress happened.",
    });
  }

  if (githubCommits + githubReleases > 0) {
    highlights.push({
      value: (githubCommits + githubReleases).toString(),
      label: "GitHub signals",
      detail:
        "Recent commits and releases connect source activity to the page.",
    });
  }

  if (vouches.length > 0) {
    highlights.push({
      value: vouches.length.toString(),
      label: "Named vouch",
      detail: "People who saw the work can validate contribution and outcome.",
    });
  }

  if (builder.metricLabel && builder.metricValue) {
    highlights.push({
      value: builder.metricValue,
      label: builder.metricLabel,
      detail: "A concrete outcome is attached to the project page.",
    });
  }

  return highlights.slice(0, 4);
}

function ProofSummary({
  builder,
  highlights,
  contactLink,
}: {
  builder: PublicBuilder;
  highlights: Array<{ value: string; label: string; detail: string }>;
  contactLink: { href: string; label: string } | null;
}) {
  if (highlights.length === 0) {
    return null;
  }

  return (
    <section className="rounded-3xl border border-glass-border bg-glass-fill p-5 shadow-xl backdrop-blur-surface sm:p-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.86fr)_minmax(0,1.14fr)] lg:items-start">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-tertiary">
            What this shows
          </p>
          <h2 className="mt-2 text-[24px] font-semibold leading-tight text-foreground sm:text-[28px]">
            A compact project page for {builder.name}.
          </h2>
          <p className="mt-3 max-w-[560px] text-[14px] leading-6 text-foreground-secondary">
            The page is organized around inspectable work, dated progress,
            source signals, and third-party validation, so reviewers can scan
            project evidence before asking for a resume.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <a
              href="#projects"
              className="inline-flex h-10 items-center rounded-full bg-foreground px-5 text-[13px] font-semibold text-background transition-colors hover:bg-foreground/90"
            >
              Inspect work
            </a>
            {contactLink ? (
              <a
                href={contactLink.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center rounded-full border border-glass-border bg-glass-fill-elevated px-5 text-[13px] font-medium text-foreground transition-colors hover:bg-glass-fill-strong"
              >
                {contactLink.label}
              </a>
            ) : null}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {highlights.map((highlight) => (
            <div
              key={`${highlight.label}-${highlight.value}`}
              className="rounded-card border border-glass-border bg-glass-fill-elevated p-4"
            >
              <p className="text-[28px] font-semibold leading-none text-foreground">
                {highlight.value}
              </p>
              <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground-tertiary">
                {highlight.label}
              </p>
              <p className="mt-2 text-[12px] leading-5 text-foreground-secondary">
                {highlight.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FeaturedProofPacket({
  handle,
  project,
  token,
}: {
  handle: string;
  project: PublicProject | undefined;
  token?: string;
}) {
  if (!project) {
    return null;
  }

  const forwardedToken =
    token && project.privacy !== "public" ? token : undefined;
  const href = `/b/${handle}/${project.slug || project.id}${
    forwardedToken ? `?token=${encodeURIComponent(forwardedToken)}` : ""
  }`;
  const proofClaims =
    project.proofStatements && project.proofStatements.length > 0
      ? project.proofStatements.slice(0, 2)
      : [
          project.description ||
            "This project turns shipped work into an inspectable project page.",
        ];
  const evidence = [
    project.projectUrl ? "Live artifact" : null,
    project.githubRepoUrl ? "Repository" : null,
    project.metricLabel && project.metricValue
      ? `${project.metricValue} ${project.metricLabel}`
      : null,
    ...(project.primarySkills ?? []).slice(0, 2),
  ].filter((item): item is string => Boolean(item));

  return (
    <section className="rounded-[2rem] border border-glass-border bg-surface-elevated p-5 shadow-2xl shadow-black/5 sm:p-7">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-[640px]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-tertiary">
            Featured project page
          </p>
          <h2 className="mt-3 text-[30px] font-semibold leading-tight text-foreground sm:text-[38px]">
            {project.title}
          </h2>
          {project.description ? (
            <p className="mt-3 text-[15px] leading-7 text-foreground-secondary">
              {project.description}
            </p>
          ) : null}
        </div>
        <Link
          href={href}
          className="inline-flex h-11 w-fit shrink-0 items-center rounded-full bg-foreground px-5 text-[13px] font-semibold text-background transition-colors hover:bg-foreground/90"
        >
          Open project page
        </Link>
      </div>
      <div className="mt-7 grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-foreground-secondary">
            What this shows
          </p>
          <div className="mt-3 space-y-3">
            {proofClaims.map((claim) => (
              <p
                key={claim}
                className="border-l border-foreground/20 pl-4 text-[15px] leading-7 text-foreground"
              >
                {claim}
              </p>
            ))}
          </div>
        </div>
        <aside className="rounded-[1.5rem] border border-glass-border bg-background px-4 py-4">
          <p className="text-[12px] font-medium text-foreground">Evidence</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(evidence.length > 0
              ? evidence
              : ["Add demo, repo, or vouch"]
            ).map((item) => (
              <span
                key={item}
                className="rounded-full border border-glass-border bg-glass-fill px-3 py-1 text-[12px] text-foreground-secondary"
              >
                {item}
              </span>
            ))}
          </div>
          <p className="mt-5 text-[12px] font-medium text-foreground">
            Current ask
          </p>
          <p className="mt-2 text-[13px] leading-5 text-foreground-secondary">
            {project.currentAsk || "Inspect the work and validate the project."}
          </p>
        </aside>
      </div>
    </section>
  );
}

export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const { handle } = await params;
  const { token } = await searchParams;
  let builder: Awaited<ReturnType<typeof getBuilderByHandle>> = null;

  try {
    builder = await withPublicLookupTimeout(
      getBuilderByHandle(handle, { shareToken: token }),
    );
  } catch (_err) {
    return { title: "Profile Not Found - Buffalo" };
  }

  if (!builder) {
    return { title: "Profile Not Found — Buffalo" };
  }

  const description = builder.oneLiner || `${builder.name}'s builder journey`;

  const siteUrl = getSiteUrl();
  const profileToken = isProfileShareToken(builder, token) ? token : undefined;
  const profileUrl = getProfileUrl(siteUrl, handle, profileToken);

  return {
    title: `${builder.name} — Buffalo`,
    description,
    alternates: {
      types: {
        "application/json": getProfileJsonUrl(siteUrl, handle, profileToken),
      },
    },
    openGraph: {
      title: `${builder.name} — Buffalo`,
      description,
      url: profileUrl,
      images: [`${siteUrl}/api/og/builder/${handle}`],
    },
    twitter: {
      card: "summary_large_image",
      title: `${builder.name} — Buffalo`,
      description,
      images: [`${siteUrl}/api/og/builder/${handle}`],
    },
  };
}

export default async function BuilderProofPage({
  params,
  searchParams,
}: Props) {
  const { handle } = await params;
  const { token } = await searchParams;

  let builder: Awaited<ReturnType<typeof getBuilderByHandle>> = null;

  try {
    builder = await withPublicLookupTimeout(
      getBuilderByHandle(handle, {
        shareToken: token,
      }),
    );
  } catch (_err) {
    notFound();
  }

  if (!builder) {
    notFound();
  }

  let legacyMilestones: Milestone[] = [];
  let newMilestones: Milestone[] = [];
  let vouches: Awaited<ReturnType<typeof getVouchesForBuilder>> = [];
  let projects: Awaited<ReturnType<typeof getBuilderProjects>> = [];
  let workEntries: WorkEntry[] = [];

  try {
    [legacyMilestones, newMilestones, vouches, projects, workEntries] =
      await Promise.all([
        getLegacyMilestones(builder.uid),
        getNewMilestones(builder.uid),
        getVouchesForBuilder(builder.uid),
        getBuilderProjects(builder.uid),
        getWorkEntries(builder.uid, { publicOnly: true, limit: 50 }),
      ]);
  } catch (_err) {
    // Firestore indexes may not be ready yet — degrade gracefully
  }

  const siteUrl = getSiteUrl();
  const profileToken = isProfileShareToken(builder, token) ? token : undefined;
  const profileUrl = getProfileUrl(siteUrl, handle, profileToken);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      name: builder.name,
      url: profileUrl,
      ...(builder.bio ? { description: builder.bio } : {}),
      ...(builder.oneLiner ? { jobTitle: builder.oneLiner } : {}),
      ...(builder.avatarUrl ? { image: builder.avatarUrl } : {}),
    },
    potentialAction: {
      "@type": "ReadAction",
      target: getProfileJsonUrl(siteUrl, handle, profileToken),
      encodingFormat: "application/json",
    },
  };

  // Filter to public projects only, plus the exact project token being shared.
  const visibleProjects = projects.filter((p) => isProjectVisible(p, token));
  const visibleProjectIds = new Set(
    visibleProjects.map((project) => project.id),
  );
  const visibleWorkEntries = workEntries.filter((entry) =>
    hasVisibleProjectScope(entry.projectId, visibleProjectIds),
  );
  const visibleVouches = vouches.filter((vouch) =>
    hasVisibleProjectScope(vouch.projectId, visibleProjectIds),
  );
  const visibleLegacyMilestones = legacyMilestones.filter((milestone) =>
    hasVisibleProjectScope(milestone.projectId, visibleProjectIds),
  );
  const publishedNewMilestones = newMilestones.filter(
    (milestone) =>
      milestone.publishedAt &&
      hasVisibleProjectScope(milestone.projectId, visibleProjectIds),
  );
  const visibleGithubStats = filterGithubStatsToVisibleProjects(
    builder.githubStats,
    visibleProjects,
  );
  const publicBuilder: PublicBuilder = {
    ...builder,
    githubStats: visibleGithubStats ?? undefined,
  };
  const contactLink = getContactLink(publicBuilder);
  const proofHighlights = getProofHighlights({
    builder: publicBuilder,
    projects: visibleProjects,
    workEntries: visibleWorkEntries,
    vouches: visibleVouches,
    milestones: publishedNewMilestones,
  });
  const clientBuilder = toPublicClientBuilder(publicBuilder);
  const clientLegacyMilestones = toSerializable(visibleLegacyMilestones);
  const clientNewMilestones = toSerializable(publishedNewMilestones);
  const clientVisibleProjects = toPublicClientProjects(visibleProjects);
  const clientWorkEntries = toSerializable(visibleWorkEntries);
  const clientVouches = toPublicClientVouches(visibleVouches);

  // ── Section order (with hidden section support) ──────────────────
  const rawOrder = builder.sectionOrder ?? [...PROOF_PAGE_SECTIONS];
  const hiddenSections = new Set<string>();
  const sectionOrder: ProofPageSection[] = [];

  for (const entry of rawOrder) {
    if (typeof entry === "string" && entry.startsWith("-")) {
      hiddenSections.add(entry.slice(1));
    } else if (
      typeof entry === "string" &&
      (PROOF_PAGE_SECTIONS as readonly string[]).includes(entry)
    ) {
      sectionOrder.push(entry as ProofPageSection);
    }
  }

  // Append any sections not in saved order
  for (const section of PROOF_PAGE_SECTIONS) {
    if (!sectionOrder.includes(section) && !hiddenSections.has(section)) {
      sectionOrder.push(section);
    }
  }

  // ── Section registry ────────────────────────────────────────────
  const sectionRegistry: Record<ProofPageSection, ReactNode | null> = {
    languages:
      publicBuilder.githubStats?.languages &&
      Object.keys(publicBuilder.githubStats.languages).length > 0 ? (
        <LanguageBar languages={publicBuilder.githubStats.languages} />
      ) : null,

    "top-repos":
      publicBuilder.githubStats?.topRepos &&
      publicBuilder.githubStats.topRepos.length > 0 ? (
        <TopRepos topRepos={publicBuilder.githubStats.topRepos} />
      ) : null,

    projects:
      visibleProjects.length > 0 ? (
        <ProjectGrid
          projects={clientVisibleProjects}
          handle={handle}
          workEntries={clientWorkEntries}
          vouches={clientVouches}
          shareToken={token}
        />
      ) : null,

    vouches:
      visibleVouches.length > 0 ? (
        <div className="space-y-3">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground-tertiary">
                Witnessed work
              </p>
              <h2 className="mt-2 text-[22px] font-semibold text-foreground">
                People who saw the work happen.
              </h2>
            </div>
            <span className="rounded-full border border-glass-border bg-glass-fill-elevated px-3 py-1 text-[12px] text-foreground-secondary">
              {visibleVouches.length} vouch
              {visibleVouches.length === 1 ? "" : "es"}
            </span>
          </div>
          <div className="grid gap-3">
            {visibleVouches.map((v) => (
              <div
                key={v.id}
                className="rounded-shell border border-glass-border bg-glass-fill-elevated px-5 py-4 shadow-xl backdrop-blur-surface"
              >
                {v.text ? (
                  <p className="text-[15px] leading-7 text-foreground">
                    &ldquo;{v.text}&rdquo;
                  </p>
                ) : null}
                <div className="mt-4 grid gap-3 text-[12px] text-foreground-secondary sm:grid-cols-3">
                  {v.contribution ? (
                    <p>
                      <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground-tertiary">
                        Contribution
                      </span>
                      {v.contribution}
                    </p>
                  ) : null}
                  {v.outcome ? (
                    <p>
                      <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground-tertiary">
                        Outcome
                      </span>
                      {v.outcome}
                    </p>
                  ) : null}
                  {v.relationship ? (
                    <p>
                      <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground-tertiary">
                        Relationship
                      </span>
                      {v.relationship}
                    </p>
                  ) : null}
                </div>
                <p className="mt-4 text-[12px] font-medium text-foreground">
                  {v.authorName}
                  {v.authorRole ? (
                    <span className="font-normal text-foreground-secondary">
                      {" "}
                      / {v.authorRole}
                    </span>
                  ) : null}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null,

    // Journey is the hero section — always render it. The component
    // handles its own empty state ("No milestones yet") so visitors
    // understand what this section is even for new builders.
    journey: (
      <ProofPageJourney
        builder={clientBuilder}
        milestones={clientLegacyMilestones}
        newMilestones={clientNewMilestones}
        projects={clientVisibleProjects}
        workEntries={clientWorkEntries}
        handle={handle}
        // Only pass commit activity when GitHub is connected — the
        // heatmap should not render an empty GitHub chart for
        // builders who aren't developers.
        commitActivity={clientBuilder.githubStats?.commitActivity}
      />
    ),

    // Activity section: GitHub stats for devs, work entries for everyone else
    "github-activity": publicBuilder.githubStats ? (
      <GitHubActivity
        recentCommits={publicBuilder.githubStats.recentCommits}
        releases={publicBuilder.githubStats.releases}
        githubUsername={publicBuilder.githubUsername}
      />
    ) : null,

    metrics:
      builder.metricLabel && builder.metricValue ? (
        <ScrollReveal>
          <div className="space-y-2">
            <p className="text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
              IMPACT
            </p>
            <div className="rounded-xl border border-glass-border bg-glass-fill p-6">
              <p className="text-3xl font-bold text-foreground">
                {builder.metricValue}
              </p>
              <p className="mt-1 text-[10px] font-mono uppercase tracking-wider text-foreground-secondary">
                {builder.metricLabel}
              </p>
            </div>
          </div>
        </ScrollReveal>
      ) : null,

    opportunities: null,
  };

  const pageContent = (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <EvaluatorBanner />
      {/* Ambient glows behind the proof document. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[780px] overflow-hidden"
      >
        <div
          className="absolute left-1/2 top-[-120px] h-[760px] w-[920px] -translate-x-1/2 rounded-full"
          style={{
            background:
              "radial-gradient(circle, hsl(var(--primary) / 0.16) 0%, hsl(var(--primary) / 0.05) 36%, transparent 70%)",
            opacity: 0.72,
          }}
        />
        <div
          className="absolute right-[-200px] top-[420px] h-[620px] w-[620px] rounded-full"
          style={{
            background:
              "radial-gradient(circle, hsl(var(--muted-foreground) / 0.12) 0%, transparent 64%)",
            opacity: 0.55,
          }}
        />
      </div>
      <div className="relative mx-auto max-w-[1000px] space-y-12 px-5 py-20 md:px-8 md:py-28">
        {/* Identity is always first and not reorderable. */}
        <div className="space-y-5">
          <ProofPageIdentity
            builder={clientBuilder}
            siteUrl={siteUrl}
            projectCount={visibleProjects.length}
            vouchCount={visibleVouches.length}
            workEntryCount={visibleWorkEntries.length}
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <ShareButton />
            <div className="flex flex-wrap items-center gap-2">
              <QRButton url={profileUrl} name={builder.name} />
              {contactLink ? (
                <a
                  href={contactLink.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center rounded-full border border-glass-border bg-glass-fill-elevated px-4 py-1.5 text-xs text-foreground-secondary transition-colors hover:bg-glass-fill-strong hover:text-foreground"
                >
                  {contactLink.label}
                </a>
              ) : null}
            </div>
          </div>
          <FeaturedProofPacket
            handle={handle}
            project={clientVisibleProjects[0]}
            token={token}
          />
        </div>

        <ProofSummary
          builder={builder}
          highlights={proofHighlights}
          contactLink={contactLink}
        />

        {/* Ordered sections. */}
        {sectionOrder.map((sectionId) => {
          const node = sectionRegistry[sectionId];
          if (!node) {
            const empty = SECTION_EMPTY_COPY[sectionId];
            if (!empty) {
              return null;
            }
            return (
              <OwnerOnlyEmptyState
                key={sectionId}
                builderUid={builder.uid}
                message={empty.message}
                actionLabel={empty.actionLabel}
                actionHref={`/b/${handle}/edit`}
              />
            );
          }
          return (
            <div
              key={sectionId}
              id={sectionId === "projects" ? "projects" : undefined}
            >
              {node}
            </div>
          );
        })}

        {/* Footer. */}
        <div className="pt-10 text-center">
          <p className="text-xs text-foreground-secondary/60">
            Built on Buffalo Projects ·{" "}
            <Link
              href="/"
              className="text-foreground-secondary/60 hover:text-primary transition-colors"
            >
              Create projects you can send
            </Link>
          </p>
        </div>
      </div>

      <ViewTracker handle={handle} />
      <OwnerToolbar builderUid={builder.uid} />
    </>
  );

  return pageContent;
}

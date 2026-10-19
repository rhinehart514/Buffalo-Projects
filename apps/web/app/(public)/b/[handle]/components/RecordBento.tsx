"use client";

/** Public personal page: an introduction, selected work, and supporting context. */

import { m, useReducedMotion } from "motion/react";
import { Link } from "next-view-transitions";
import { useEffect, useState } from "react";

import { formatDisplayName } from "./builderPageHelpers";
import { OrganizationCreditsTile } from "./OrganizationCreditsTile";
import { ProofLedgerCard, type ProofLedgerGroup } from "./ProofLedgerCard";
import type {
  PublicBuilderClient,
  PublicGitHubStats,
  PublicProjectClient,
  PublicVouchClient,
} from "./publicTypes";
import {
  RecordCard,
  type RecordCardStatus,
  type RecordEvidenceEntry,
} from "./RecordCard";
import { ShippedTile } from "./ShippedTile";
import { ShownSkillsTile } from "./ShownSkillsTile";
import { StatCard } from "./StatCard";

import { BentoTile } from "@/components/composition/Bento";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Display } from "@/components/ui/Display";
import { StatusGlyph } from "@/components/ui/StatusBadge";
import {
  ArrowUpRight,
  GitCommitHorizontal,
  Github,
  Globe,
  Linkedin,
  Lock,
  Twitter,
  type LucideIcon,
} from "@/icons";
import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";
import type { PublicEngagementCredit } from "@/projectEngagements/contracts";
import type { ShownSkill } from "@/projects/skills";
import type { ProfileShip } from "@/shipped/shipLog";
interface RecordBentoProps {
  builder: PublicBuilderClient;
  shownSkills?: readonly ShownSkill[];
  /** Preview uses the saved public projection without a viewer-specific request. */
  preview?: boolean;
  handle: string;
  token?: string;
  featuredProject: PublicProjectClient | null;
  /** Foreground + quiet projects beyond the featured one. */
  otherProjects: readonly PublicProjectClient[];
  vouches: readonly PublicVouchClient[];
  projectCount: number;
  vouchCount: number;
  workEntryCount: number;
  /** Public GitHub ship-signal, scoped to visible projects. */
  githubStats?: PublicGitHubStats;
  /** Request-time clock, threaded so relative labels don't freeze at SSR. */
  nowMs: number;
  /** Organization credits both sides agreed to show. */
  organizationCredits?: readonly PublicEngagementCredit[];
  /** Ship-log posts the person chose to show here. */
  ships?: readonly ProfileShip[];
}

export function RecordBento({
  builder,
  shownSkills = [],
  preview = false,
  handle,
  token,
  featuredProject,
  otherProjects,
  vouches,
  projectCount,
  vouchCount,
  workEntryCount,
  githubStats,
  nowMs,
  organizationCredits = [],
  ships = [],
}: RecordBentoProps) {
  const reduce = useReducedMotion() ?? false;
  const aboutLine = strongLine(builder.bio, 24);
  const links = outboundLinks(builder);
  // Up to three named witnesses, rendered as the canonical proof ledger.
  const ledgerVouches = vouches.slice(0, 3);

  // A record with no published project leads with whatever real ship-signal
  // exists. The GitHub cadence is the single "this person ships" proof before a
  // project is public; it gets promoted to a real focal in the sparse case.
  const cadence = githubStats ? cadenceModel(githubStats) : null;
  const isSparse = !featuredProject && otherProjects.length === 0;
  const hasGithubSignal = Boolean(cadence && cadence.total > 0);
  const githubFocal = isSparse && hasGithubSignal;

  // The owner of a thin record gets an in-place publish prompt (client-gated on
  // handle match). A stranger sees only the honest sparse composition. With no
  // work AND no github signal, the sparse state still needs a deliberate,
  // aspirational read — never a flat empty canvas.
  const sparseHasAnyProof = hasGithubSignal || aboutLine !== null;

  // One-shot settle entrance: identity, then focal, then the wall. Reduced
  // motion renders everything in place (no transform, opacity-only off).
  const containerVariants = reduce
    ? undefined
    : ANIMATIONS.variants.staggerContainer;
  const itemVariants = reduce ? undefined : staggerSettle;

  return (
    <m.section
      className="relative space-y-10 md:space-y-12"
      initial={reduce ? undefined : "initial"}
      animate={reduce ? undefined : "animate"}
      variants={containerVariants}
    >
      <m.div
        variants={itemVariants}
        className="border-b border-border pb-8 md:pb-12"
      >
        <RecordIdentityRow
          builder={builder}
          projectCount={projectCount}
          vouchCount={vouchCount}
          workEntryCount={workEntryCount}
          lastShippedMs={cadence?.lastShippedMs ?? null}
          nowMs={nowMs}
        />
      </m.div>
      {aboutLine || links.length > 0 ? (
        <m.div
          variants={itemVariants}
          className="grid min-w-0 gap-8 sm:grid-cols-2"
        >
          {aboutLine ? (
            <section aria-labelledby="public-about-heading">
              <h2
                id="public-about-heading"
                className="text-sm font-medium text-foreground"
              >
                About
              </h2>
              <p className="mt-3 max-w-[70ch] break-words text-sm leading-7 text-foreground-secondary">
                {aboutLine}
              </p>
            </section>
          ) : null}
          {links.length > 0 ? <LinksTile links={links} /> : null}
        </m.div>
      ) : null}
      <m.section
        variants={itemVariants}
        aria-labelledby="public-proof-heading"
        className="space-y-8 border-t border-border pt-8"
      >
        <h2
          id="public-proof-heading"
          className="text-xl font-semibold text-foreground"
        >
          Proof
        </h2>
        <ShownSkillsTile
          skills={shownSkills}
          handle={handle}
          token={token}
          preview={preview}
          headingLevel={3}
        />
        <div className="grid min-w-0 gap-8 sm:grid-cols-2">
          <ShippedTile ships={ships} headingLevel={3} />
          <OrganizationCreditsTile
            credits={organizationCredits}
            token={token}
            headingLevel={3}
          />
          {ledgerVouches.length > 0 ? (
            <VouchLedger vouches={ledgerVouches} />
          ) : null}
          {cadence && cadence.total > 0 ? (
            githubFocal ? (
              <GithubShipFocal cadence={cadence} builder={builder} />
            ) : (
              <CadenceTile cadence={cadence} />
            )
          ) : null}
        </div>
      </m.section>
      {!isSparse ? (
        <m.section
          variants={itemVariants}
          aria-labelledby="public-projects-heading"
          className="min-w-0 space-y-8 border-t border-border pt-8"
        >
          <div className="flex items-center justify-between gap-4">
            <h2
              id="public-projects-heading"
              className="text-xl font-semibold text-foreground"
            >
              Projects
            </h2>
            <span className="text-xs tabular-nums text-foreground-secondary">
              {projectCount} {projectCount === 1 ? "project" : "projects"}
            </span>
          </div>
          {featuredProject ? (
            <FeaturedRecord
              project={featuredProject}
              handle={handle}
              token={token}
              nowMs={nowMs}
            />
          ) : null}
          {otherProjects.length > 0 ? (
            <div className="grid min-w-0 grid-cols-1 gap-6 sm:grid-cols-2 [&>*]:min-w-0 [&>*]:col-span-1">
              {otherProjects.map((project) => (
                <ProjectRecord
                  key={project.id}
                  project={project}
                  handle={handle}
                  token={token}
                  nowMs={nowMs}
                />
              ))}
            </div>
          ) : null}
        </m.section>
      ) : null}
      {isSparse ? (
        <m.div variants={itemVariants}>
          <OwnerPublishPrompt handle={handle} hasAnyProof={sparseHasAnyProof} />
        </m.div>
      ) : null}
    </m.section>
  );
}

interface CadenceModel {
  /** 52 weekly commit counts, oldest → newest. */
  weeks: number[];
  /** Total commits across the window. */
  total: number;
  /** Active weeks in the window. */
  activeWeeks: number;
  /** Public repo count. */
  repoCount: number;
  /** Top languages by repo share. */
  languages: string[];
  /** ms of the most recent ship, or null. */
  lastShippedMs: number | null;
  /** Peak weekly count (for bar scaling). */
  peak: number;
}

function cadenceModel(stats: PublicGitHubStats): CadenceModel {
  const weeks = stats.commitActivity ?? [];
  const total = weeks.reduce((sum, n) => sum + n, 0);
  const activeWeeks = weeks.filter((n) => n > 0).length;
  const peak = weeks.reduce((max, n) => (n > max ? n : max), 0);
  const languages = Object.entries(stats.languages ?? {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name]) => name);
  const lastCommitMs = (stats.recentCommits ?? []).reduce<number | null>(
    (latest, c) => {
      const t = new Date(c.date).getTime();
      if (Number.isNaN(t)) {
        return latest;
      }
      return latest === null || t > latest ? t : latest;
    },
    null,
  );
  // Fall back to the synced clock if recentCommits is thin but activity exists.
  const lastShippedMs =
    lastCommitMs ??
    (total > 0 && stats.syncedAt
      ? (() => {
          const t = new Date(stats.syncedAt).getTime();
          return Number.isNaN(t) ? null : t;
        })()
      : null);
  return {
    weeks,
    total,
    activeWeeks,
    repoCount: stats.repoCount ?? 0,
    languages,
    lastShippedMs,
    peak,
  };
}

/** A 26-week (half-year) commit bar wall — the "wall of green" ship signal. */
function CommitWall({
  weeks,
  peak,
  count = 26,
  className,
}: {
  weeks: number[];
  peak: number;
  count?: number;
  className?: string;
}) {
  const recent = weeks.slice(-count);
  // Pad to a stable column count so the wall never reflows on a thin record.
  const padded: number[] =
    recent.length < count
      ? [...new Array<number>(count - recent.length).fill(0), ...recent]
      : recent;
  return (
    <div className={cn("flex items-end gap-[3px]", className)} aria-hidden>
      {padded.map((n, i) => {
        const ratio = peak > 0 ? n / peak : 0;
        // Floor non-zero weeks so a single commit still reads; zero weeks sit
        // as a faint baseline tick.
        const heightPct = n > 0 ? 20 + ratio * 80 : 0;
        return (
          <span
            key={i}
            className={cn(
              "w-full flex-1 rounded-badge",
              n > 0 ? "bg-success/70" : "bg-foreground/[0.06]",
            )}
            style={{ height: n > 0 ? `${heightPct}%` : "10%" }}
          />
        );
      })}
    </div>
  );
}

/** The monumental sparse-state proof — GitHub cadence at focal scale. */
function GithubShipFocal({
  cadence,
  builder,
}: {
  cadence: CadenceModel;
  builder: PublicBuilderClient;
}) {
  const username = builder.githubUsername;
  const profileHref = username ? `https://github.com/${username}` : undefined;
  // Active weeks is a genuine RATIO (weeks shipped / window), so it reads as the
  // meter layout — the rest are counts on the default solid-panel split.
  const windowWeeks = cadence.weeks.length || 52;
  const activeRatio = windowWeeks > 0 ? cadence.activeWeeks / windowWeeks : 0;
  return (
    <BentoTile span={4} tall tone="raised" padding="lg" className="relative">
      <div className="flex flex-col">
        <p className="eyebrow">GitHub activity</p>
        <Display as="h2" size="md" className="mt-2">
          Public code activity
        </Display>
        <p className="mt-2 max-w-[42ch] text-[15px] leading-7 text-foreground-secondary [text-wrap:pretty]">
          Commit activity from connected public repositories.
        </p>
      </div>

      {/* The wall of green — the half-year cadence at scale. */}
      <CommitWall
        weeks={cadence.weeks}
        peak={cadence.peak}
        count={26}
        className="mt-6 h-20"
      />

      {/* The proof numbers as the canonical card=layout×material StatCard: the
          counts are the solid-panel default (split × solid); active weeks is a
          ratio, so it reads as the meter layout — the showcase of the new card
          system, fed by real ship-signal. */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard label="commits" value={cadence.total} />
        <StatCard
          layout="meter"
          label="active weeks"
          value={cadence.activeWeeks}
          suffix={`/ ${windowWeeks}`}
          progress={activeRatio}
        />
        {cadence.repoCount > 0 ? (
          <StatCard
            label={`repo${cadence.repoCount === 1 ? "" : "s"}`}
            value={cadence.repoCount}
          />
        ) : null}
      </div>

      {cadence.languages.length > 0 || profileHref ? (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          {cadence.languages.length > 0 ? (
            <p className="text-[12px] text-foreground-tertiary">
              {cadence.languages.join(" · ")}
            </p>
          ) : (
            <span />
          )}
          {profileHref ? (
            <ButtonLink
              href={profileHref}
              target="_blank"
              rel="noopener noreferrer"
              variant="ghost"
              size="sm"
            >
              <Badge
                variant="secondary"
                appearance="ghost"
                size="sm"
                logo="github"
                aria-hidden
              />
              @{username}
              <ArrowUpRight size={13} strokeWidth={2} aria-hidden />
            </ButtonLink>
          ) : null}
        </div>
      ) : null}
    </BentoTile>
  );
}

/** The demoted cadence tile when work IS the focal. */
function CadenceTile({ cadence }: { cadence: CadenceModel }) {
  return (
    <BentoTile span={2} className="self-start">
      <div className="flex items-center justify-between gap-2">
        <h2 className="eyebrow">Cadence</h2>
        <span className="inline-flex items-center gap-1 text-[11px] text-foreground-tertiary">
          <GitCommitHorizontal size={13} strokeWidth={1.8} aria-hidden />
          {cadence.total} commits
        </span>
      </div>
      <CommitWall
        weeks={cadence.weeks}
        peak={cadence.peak}
        count={26}
        className="mt-4 h-10"
      />
      <p className="mt-3 text-[12px] text-foreground-tertiary">
        {cadence.activeWeeks} active weeks
        {cadence.repoCount > 0
          ? ` · ${cadence.repoCount} repo${cadence.repoCount === 1 ? "" : "s"}`
          : ""}
      </p>
    </BentoTile>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OUTBOUND LINKS — collapsed into one compact tile
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function LinksTile({ links }: { links: LinkTileData[] }) {
  return (
    <BentoTile span={2} className="self-start">
      <h2 className="eyebrow">Links</h2>
      <ul className="mt-3 flex flex-col gap-0.5">
        {links.map((link) => (
          <li key={link.label}>
            <a
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="group/link -mx-2 flex items-center gap-3 rounded-control px-2 py-2 transition-colors duration-150 hover:bg-muted/45 focus-visible:bg-muted/45 focus-blue"
            >
              <link.Icon
                size={16}
                strokeWidth={1.8}
                aria-hidden
                className="shrink-0 text-foreground-secondary"
              />
              <span className="text-[13px] font-medium text-foreground">
                {link.label}
              </span>
              <span className="ml-auto inline-flex items-center gap-1 text-[12px] text-foreground-tertiary">
                {link.display}
                <ArrowUpRight
                  size={13}
                  strokeWidth={1.8}
                  aria-hidden
                  className="transition-transform duration-200 ease-out group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5 group-focus-visible/link:translate-x-0.5 group-focus-visible/link:-translate-y-0.5 motion-reduce:transition-none"
                />
              </span>
            </a>
          </li>
        ))}
      </ul>
    </BentoTile>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// VOUCH LEDGER — named witnesses as the canonical proof ledger
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function VouchLedger({ vouches }: { vouches: readonly PublicVouchClient[] }) {
  const groups: ProofLedgerGroup[] = [
    {
      key: "vouches",
      label: "Vouches",
      rows: vouches.map((vouch) => {
        const name = vouch.authorName ?? "A witness";
        const role = vouch.authorRole ?? vouch.relationship ?? undefined;
        return {
          key: vouch.id,
          // The voucher's monogram as the leading glyph — a named witness,
          // not an anonymous source.
          glyph: (
            <span className="text-[13px] font-semibold text-foreground">
              {monogram(name)}
            </span>
          ),
          // The attestation reads as the primary claim; the witness signs it.
          primary: vouch.text ? `“${vouch.text}”` : name,
          secondary: vouch.text ? (role ? `${name} · ${role}` : name) : role,
        };
      }),
    },
  ];
  return <ProofLedgerCard groups={groups} />;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OWNER PUBLISH PROMPT — wired into the live body, client-gated on handle
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/** A signed-in viewer who can mint an ID token, or null when signed out. */
interface OwnerAuthUser {
  getIdToken: () => Promise<string>;
}

/** Attach an auth listener; resolves to its detach function. */
export type SubscribeToOwnerAuth = (
  onUser: (user: OwnerAuthUser | null) => void,
) => Promise<() => void>;

const subscribeToFirebaseAuth: SubscribeToOwnerAuth = async (onUser) => {
  const { getAuth, onAuthStateChanged } = await import("firebase/auth");
  return onAuthStateChanged(getAuth(), onUser);
};

export function OwnerPublishPrompt({
  handle,
  hasAnyProof,
  subscribeToAuth = subscribeToFirebaseAuth,
}: {
  handle: string;
  hasAnyProof: boolean;
  subscribeToAuth?: SubscribeToOwnerAuth;
}) {
  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    void subscribeToAuth((user) => {
      if (!user) {
        if (active) {
          setIsOwner(false);
        }
        return;
      }
      void user
        .getIdToken()
        .then((token) =>
          fetch("/api/builder", {
            headers: { Authorization: `Bearer ${token}` },
          }),
        )
        .then(async (response) => {
          if (!response.ok || !active) {
            return;
          }
          const data = (await response.json()) as {
            builder?: { handle?: string } | null;
          };
          if (active) {
            setIsOwner(data.builder?.handle === handle);
          }
        })
        .catch(() => {
          if (active) {
            setIsOwner(false);
          }
        });
    })
      .then((detach) => {
        // The listener attaches after an async import. If the prompt unmounted
        // first, detach now; otherwise keep it for the effect cleanup.
        if (active) {
          unsubscribe = detach;
        } else {
          detach();
        }
      })
      .catch(() => {
        // Firebase not initialized — stay hidden.
      });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [handle, subscribeToAuth]);

  if (!isOwner) {
    return null;
  }

  return (
    <BentoTile span={4} tone="raised" padding="lg" className="relative">
      <p className="eyebrow">Only you can see this</p>
      <h2 className="mt-2 text-[20px] font-semibold tracking-tight text-foreground sm:text-[24px]">
        {hasAnyProof
          ? "Choose which projects appear on your profile."
          : "You haven’t shared a project here yet."}
      </h2>
      <p className="mt-2 max-w-[52ch] text-[14px] leading-6 text-foreground-secondary [text-wrap:pretty]">
        You can keep working privately and publish a project when you want
        people to see it. Changing your profile visibility does not publish
        private projects or work entries.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <ButtonLink render={<Link href="/app" />}>Your work</ButtonLink>
        <ButtonLink render={<Link href="/app/profile" />} variant="ghost">
          <Lock size={14} strokeWidth={1.8} aria-hidden />
          Visibility settings
        </ButtonLink>
      </div>
    </BentoTile>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// FEATURED + PROJECT RECORDS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function FeaturedRecord({
  project,
  handle,
  token,
  nowMs,
}: {
  project: PublicProjectClient;
  handle: string;
  token?: string;
  nowMs: number;
}) {
  const href = projectHref(project, handle, token);
  const claim =
    (project.proofStatements && project.proofStatements[0]) ||
    strongLine(project.description, 0) ||
    undefined;
  const status = projectStatus(project);
  const skills = (project.primarySkills ?? []).slice(0, 4);
  const evidence = projectEvidence(project);
  const lastShipped = shippedLabel(project, nowMs);

  return (
    <div className="flex flex-col gap-3">
      <RecordCard
        variant="featured"
        title={project.title}
        claim={claim}
        coverImageUrl={project.coverImageUrl}
        status={status}
        skills={skills}
        lastShipped={lastShipped}
        evidence={evidence}
        evidenceCount={evidence.length || undefined}
        viewTransitionName={`vt-project-${project.id}`}
      />
      <OpenWorkLink
        href={href}
        projectId={project.id}
        label={`Open ${project.title}`}
      />
    </div>
  );
}

function ProjectRecord({
  project,
  handle,
  token,
  nowMs,
}: {
  project: PublicProjectClient;
  handle: string;
  token?: string;
  nowMs: number;
}) {
  const href = projectHref(project, handle, token);
  const claim =
    (project.proofStatements && project.proofStatements[0]) ||
    strongLine(project.description, 0) ||
    undefined;
  const status = projectStatus(project);

  return (
    <Link
      href={href}
      prefetch={false}
      aria-label={`Open ${project.title}`}
      className={[
        "group/proj block min-w-0 [&>*]:h-full",
        "[&>*]:cursor-pointer [&>*]:transition-[transform,box-shadow] [&>*]:duration-200 [&>*]:ease-out",
        "hover:[&>*]:-translate-y-px hover:[&>*]:shadow-[var(--bp-shadow-hover)]",
        "focus-visible:outline-hidden focus-visible:[&>*]:ring-2 focus-visible:[&>*]:ring-ring/50 focus-visible:[&>*]:ring-offset-2 focus-visible:[&>*]:ring-offset-background",
        "motion-reduce:hover:[&>*]:translate-y-0 motion-reduce:[&>*]:transition-none",
      ].join(" ")}
    >
      <RecordCard
        variant="standard"
        title={project.title}
        claim={claim}
        coverImageUrl={project.coverImageUrl}
        status={status}
        lastShipped={shippedLabel(project, nowMs)}
        viewTransitionName={`vt-project-${project.id}`}
      />
    </Link>
  );
}

function OpenWorkLink({
  href,
  projectId,
  label,
  onMedia,
}: {
  href: string;
  projectId: string;
  label?: string;
  onMedia?: boolean;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      style={{ viewTransitionName: `vt-project-${projectId}` }}
      className={`inline-flex h-11 w-fit items-center gap-1.5 rounded-control px-3 text-[13px] font-medium focus-blue transition-colors duration-150 ${
        onMedia
          ? "text-[var(--bp-on-signal)]/85 hover:text-[var(--bp-on-signal)]"
          : "text-foreground-secondary hover:text-foreground"
      }`}
    >
      {label ?? "Open work"}
      <ArrowUpRight size={14} strokeWidth={2} aria-hidden />
    </Link>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// IDENTITY ROW — name at editorial display scale
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function RecordIdentityRow({
  builder,
  projectCount,
  vouchCount,
  workEntryCount,
  lastShippedMs,
  nowMs,
}: {
  builder: PublicBuilderClient;
  projectCount: number;
  vouchCount: number;
  workEntryCount: number;
  lastShippedMs: number | null;
  nowMs: number;
}) {
  // Keep short-but-real one-liners; only drop denylisted filler.
  const oneLiner = strongLine(builder.oneLiner, 0);
  const trackLabel = builder.evidenceTrack
    ? cap(builder.evidenceTrack)
    : builder.track === "operator"
      ? "Operator"
      : "Builder";
  const tags = [...new Set(builder.tags ?? [])];
  const visibleTags = tags.slice(0, 5);
  const overflowTags = tags.length - visibleTags.length;
  const counts = [
    projectCount > 0
      ? `${projectCount} project${projectCount === 1 ? "" : "s"}`
      : null,
    workEntryCount > 0
      ? `${workEntryCount} update${workEntryCount === 1 ? "" : "s"}`
      : null,
    vouchCount > 0
      ? `${vouchCount} vouch${vouchCount === 1 ? "" : "es"}`
      : null,
  ].filter(Boolean);

  // Aliveness tied to a REAL ship event, not a "last seen" timestamp. Suppressed
  // past a staleness threshold so the record never argues against shipping.
  const liveness = shipLiveness(lastShippedMs, nowMs);

  return (
    <div className="flex flex-col items-start gap-6 sm:flex-row sm:gap-8">
      <Avatar src={builder.avatarUrl} name={builder.name} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Display
            as="h1"
            size="md"
            className="break-words text-[clamp(2.5rem,5vw,4rem)] leading-[1.1]"
            style={{ viewTransitionName: "vt-record-identity" }}
          >
            {formatDisplayName(builder.name)}
          </Display>
          <Badge variant="secondary" appearance="light" size="sm">
            {trackLabel}
          </Badge>
        </div>
        {oneLiner ? (
          <p className="mt-4 max-w-[48ch] break-words text-lg leading-7 text-foreground-secondary [text-wrap:pretty]">
            {oneLiner}
          </p>
        ) : null}
        {visibleTags.length > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {visibleTags.map((tag) => (
              <Badge key={tag} variant="secondary" appearance="light" size="sm">
                {tag}
              </Badge>
            ))}
            {overflowTags > 0 ? (
              <span className="text-[12px] text-foreground-tertiary">
                +{overflowTags}
              </span>
            ) : null}
          </div>
        ) : null}
        {counts.length > 0 || liveness ? (
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-foreground-tertiary">
            {counts.length > 0 ? <span>{counts.join(" · ")}</span> : null}
            {counts.length > 0 && liveness ? <span aria-hidden>·</span> : null}
            {liveness ? (
              <span className="inline-flex items-center gap-1.5 text-foreground-secondary">
                {liveness.live ? <StatusGlyph status="live" size="sm" /> : null}
                {liveness.label}
              </span>
            ) : null}
          </p>
        ) : null}
      </div>
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// AVATAR — with broken-image fallback to the monogram
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function Avatar({ src, name }: { src?: string; name: string }) {
  const [broken, setBroken] = useState(false);
  const ring = "shadow-[var(--bp-shadow-control)] ring-1 ring-border/60";
  const vtName = { viewTransitionName: "vt-record-avatar" };
  if (!src || broken) {
    return (
      <div
        style={vtName}
        className={`flex size-16 shrink-0 items-center justify-center rounded-full bg-card text-2xl font-semibold text-foreground ${ring}`}
      >
        {monogram(name)}
      </div>
    );
  }
  return (
    <img
      src={src}
      // Decorative — the name is the adjacent h1, so the image carries no alt.
      alt=""
      width={64}
      height={64}
      loading="lazy"
      decoding="async"
      onError={() => setBroken(true)}
      style={vtName}
      className={`size-16 shrink-0 rounded-full object-cover ${ring}`}
    />
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ENTRANCE — one-shot settle item (reduced-motion renders in place)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const staggerSettle = {
  initial: { opacity: 0, y: 8 },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: ANIMATIONS.duration.enter,
      ease: ANIMATIONS.ease.out,
    },
  },
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// LOCAL HELPERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function monogram(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "?";
  }
  if (parts.length === 1) {
    return parts[0]!.slice(0, 1).toUpperCase();
  }
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

function projectHref(
  project: PublicProjectClient,
  handle: string,
  token?: string,
): string {
  const forwardedToken =
    token && project.privacy !== "public" ? token : undefined;
  return `/b/${handle}/${project.slug || project.id}${
    forwardedToken ? `?token=${encodeURIComponent(forwardedToken)}` : ""
  }`;
}

function projectStatus(project: PublicProjectClient): RecordCardStatus[] {
  const out: RecordCardStatus[] = [];
  if (project.projectUrl && project.projectUrlStatus === "live") {
    out.push("live");
  }
  if (project.privacy === "public") {
    out.push("public");
  } else if (project.privacy === "link") {
    out.push("link-only");
  }
  return out;
}

function projectEvidence(project: PublicProjectClient): RecordEvidenceEntry[] {
  const out: RecordEvidenceEntry[] = [];
  if (project.projectUrl) {
    out.push({
      id: `${project.id}-live`,
      kind: "outcome",
      title: "Live work",
      detail: hostOf(project.projectUrl),
      href: project.projectUrl,
    });
  }
  if (project.githubRepoUrl) {
    out.push({
      id: `${project.id}-repo`,
      kind: "commit",
      title: "Repository",
      detail: pathTail(project.githubRepoUrl).replace(/^@/, ""),
      href: project.githubRepoUrl,
    });
  }
  (project.proofStatements ?? []).slice(1, 4).forEach((statement, i) => {
    out.push({
      id: `${project.id}-proof-${i}`,
      kind: "outcome",
      title: statement,
    });
  });
  return out;
}

function shippedLabel(
  project: PublicProjectClient,
  nowMs: number,
): string | undefined {
  const date = toDate(project.lastActiveAt);
  if (isNaN(date.getTime())) {
    return undefined;
  }
  return `Shipped ${relativeShort(date.getTime(), nowMs)}`;
}

/** Aliveness from the last REAL ship event — suppressed when stale/unknown. */
function shipLiveness(
  lastShippedMs: number | null,
  nowMs: number,
): { label: string; live: boolean } | null {
  if (lastShippedMs === null || Number.isNaN(lastShippedMs)) {
    return null;
  }
  const days = Math.floor((nowMs - lastShippedMs) / 86400000);
  // Past ~120 days, recency argues against shipping — suppress entirely.
  if (days > 120) {
    return null;
  }
  return {
    label: `Shipped ${relativeShort(lastShippedMs, nowMs)}`,
    // The rationed-blue live dot only fires for genuinely recent work.
    live: days <= 14,
  };
}

interface LinkTileData {
  label: string;
  href: string;
  display: string;
  Icon: LucideIcon;
}

function outboundLinks(builder: PublicBuilderClient): LinkTileData[] {
  const s = builder.socialLinks;
  if (!s) {
    return [];
  }
  const out: LinkTileData[] = [];
  if (s.github) {
    out.push({
      label: "GitHub",
      href: s.github,
      display: pathTail(s.github),
      Icon: Github,
    });
  }
  if (s.linkedin) {
    out.push({
      label: "LinkedIn",
      href: s.linkedin,
      display: "Profile",
      Icon: Linkedin,
    });
  }
  if (s.twitter) {
    out.push({
      label: "X",
      href: s.twitter,
      display: pathTail(s.twitter),
      Icon: Twitter,
    });
  }
  if (s.website) {
    out.push({
      label: "Website",
      href: s.website,
      display: hostOf(s.website),
      Icon: Globe,
    });
  }
  return out;
}

function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function pathTail(url: string): string {
  try {
    const u = new URL(url);
    const tail = u.pathname.replace(/\/$/, "").split("/").filter(Boolean).pop();
    return tail ? `@${tail}` : hostOf(url);
  } catch {
    return url;
  }
}

function strongLine(value: string | undefined, minLen: number): string | null {
  if (!value) {
    return null;
  }
  const trimmed = value.trim();
  const normalized = trimmed.toLowerCase();
  if (
    trimmed.length < minLen ||
    normalized === "building..." ||
    normalized === "builder" ||
    normalized === "student"
  ) {
    return null;
  }
  return trimmed;
}

function cap(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function toDate(v: unknown): Date {
  if (v instanceof Date) {
    return v;
  }
  if (v && typeof v === "object" && "toDate" in v) {
    return (v as { toDate: () => Date }).toDate();
  }
  if (v && typeof v === "object" && "seconds" in v) {
    return new Date((v as { seconds: number }).seconds * 1000);
  }
  const d = new Date(v as string | number);
  return isNaN(d.getTime()) ? new Date(NaN) : d;
}

/** Compact relative label ("2d", "3w", "Mar") against a passed-in clock. */
function relativeShort(thenMs: number, nowMs: number): string {
  const days = Math.floor((nowMs - thenMs) / 86400000);
  if (days < 1) {
    return "today";
  }
  if (days < 7) {
    return `${days}d ago`;
  }
  const weeks = Math.floor(days / 7);
  if (weeks < 5) {
    return `${weeks}w ago`;
  }
  const months = Math.floor(days / 30);
  if (months < 12) {
    return `${months}mo ago`;
  }
  const years = Math.floor(days / 365);
  return `${years}y ago`;
}

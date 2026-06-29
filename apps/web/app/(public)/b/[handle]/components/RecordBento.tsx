"use client";

/**
 * RecordBento — the public record as ONE monumental proof, then a quiet wall.
 *
 * This is the layout of `/b/[handle]`: a slim identity row (name at editorial
 * display scale, track, skills, counts), then the builder's STRONGEST work
 * rendered as a single featured `RecordCard` at editorial scale — the one focal
 * a stranger's eye hits, so the "this person ships" verdict lands in three
 * seconds. Everything else (about, a vouch, the agent-readable twin, outbound
 * links, the rest of the work) sits beneath it, deliberately quiet.
 *
 * SPARSE STATE (the founder's literal state, and the common new-builder case):
 * when no project is public, the page is not allowed to read as half-loaded.
 * The GitHub ship-signal (commit cadence, repos, languages) becomes the proof
 * focal; the cadence beat reads as "this person ships continuously"; and the
 * record's owner gets an in-place publish prompt. The agent-readable tile and
 * outbound links are demoted beneath the work, never the de-facto hero.
 *
 * Client component: the surface owns its one-shot settle entrance, the
 * rationed-blue atmospheric light, and the owner publish gate. Each tile is
 * still gated on real data; a sparse record renders a smaller, honest wall and
 * never fills with decorative squares (the no-filler rule).
 */

import { m, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  FileJson2,
  GitCommitHorizontal,
  Github,
  Globe,
  Linkedin,
  Lock,
  Twitter,
  type LucideIcon,
} from "lucide-react";
import { Link } from "next-view-transitions";
import { useEffect, useState } from "react";

import { formatDisplayName } from "./builderPageHelpers";
import type {
  PublicBuilder,
  PublicProjectClient,
  PublicVouch,
} from "./publicTypes";

import {
  Badge,
  Bento,
  BentoTile,
  Button,
  Display,
  ProofLedgerCard,
  StatCard,
  StatusGlyph,
  type ProofLedgerGroup,
} from "@/components/ui-next";
import {
  RecordCard,
  type RecordCardStatus,
  type RecordEvidenceEntry,
} from "@/components/ui-next/RecordCard";
import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";
import type { GitHubStats } from "@/types/domain";

interface RecordBentoProps {
  builder: PublicBuilder;
  handle: string;
  token?: string;
  featuredProject: PublicProjectClient | null;
  /** Foreground + quiet projects beyond the featured one. */
  otherProjects: PublicProjectClient[];
  vouches: PublicVouch[];
  projectCount: number;
  vouchCount: number;
  workEntryCount: number;
  /** Public GitHub ship-signal, scoped to visible projects. */
  githubStats?: GitHubStats;
  /** Request-time clock, threaded so relative labels don't freeze at SSR. */
  nowMs: number;
}

export function RecordBento({
  builder,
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
  // uid match). A stranger sees only the honest sparse composition. With no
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
      className="relative flex flex-col gap-8 md:gap-10"
      initial={reduce ? undefined : "initial"}
      animate={reduce ? undefined : "animate"}
      variants={containerVariants}
    >
      {/* Atmosphere: a single restrained light source behind the identity +
          focal — the rationed blue only when something is genuinely live,
          otherwise a quiet neutral wash. Not a generic gradient-orb hero; a
          soft top-anchored light that gives the record depth and a place. */}
      <AtmosphereLight active={hasGithubSignal || !isSparse} reduce={reduce} />

      <m.div variants={itemVariants} className="relative">
        <RecordIdentityRow
          builder={builder}
          projectCount={projectCount}
          vouchCount={vouchCount}
          workEntryCount={workEntryCount}
          lastShippedMs={cadence?.lastShippedMs ?? null}
          nowMs={nowMs}
        />
      </m.div>

      {/* The one monumental focal — the strongest work at editorial scale, on
          its own row above the quiet wall so nothing competes with it. */}
      {featuredProject ? (
        <m.div variants={itemVariants} className="relative">
          <FeaturedRecord
            project={featuredProject}
            handle={handle}
            token={token}
            nowMs={nowMs}
          />
        </m.div>
      ) : githubFocal && cadence ? (
        <m.div variants={itemVariants} className="relative">
          <GithubShipFocal cadence={cadence} builder={builder} />
        </m.div>
      ) : null}

      {/* The quiet wall — supporting facets of the record, none of which is
          allowed to read as loud as the focal above. */}
      <m.div variants={itemVariants} className="relative">
        <Bento>
          {/* GitHub ship-signal as a supporting cadence tile when work IS the
              focal (so the green still reads, just demoted). */}
          {!githubFocal && cadence && cadence.total > 0 ? (
            <CadenceTile cadence={cadence} />
          ) : null}

          {/* About — the longer self-description. */}
          {aboutLine ? (
            <BentoTile span={2} className="self-start">
              <h2 className="eyebrow">About</h2>
              <p className="mt-3 text-[15px] leading-7 text-foreground-secondary [text-wrap:pretty]">
                {aboutLine}
              </p>
            </BentoTile>
          ) : null}

          {/* Named witnesses to the work — provenance, not endorsement —
              rendered as the canonical proof ledger (glyph-led hairline rows,
              one quiet verified check, never a colored status dot). */}
          {ledgerVouches.length > 0 ? (
            <BentoTile
              span={2}
              tone="bare"
              padding="none"
              className="self-start"
            >
              <VouchLedger vouches={ledgerVouches} />
            </BentoTile>
          ) : null}

          {/* The rest of the work — one standard RecordCard per project. */}
          {otherProjects.map((project) => (
            <ProjectRecord
              key={project.id}
              project={project}
              handle={handle}
              token={token}
              nowMs={nowMs}
            />
          ))}

          {/* Outbound links — collapsed into ONE compact "Links" tile so social
              links never out-weigh the work (work-first deference). */}
          {links.length > 0 ? <LinksTile links={links} /> : null}

          {/* The agent-readable twin — demoted to a quiet supporting tile, never
              the bold inverted signature on a sparse record. The work focal owns
              the loudest object; this is the proof a non-human can read it too. */}
          <AgentReadableTile handle={handle} token={token} />
        </Bento>
      </m.div>

      {/* Owner-only publish prompt on a thin record — wired into the live body,
          not a dead component tree. A stranger never sees this. */}
      {isSparse ? (
        <m.div variants={itemVariants} className="relative">
          <OwnerPublishPrompt
            builderUid={builder.uid}
            hasAnyProof={sparseHasAnyProof}
          />
        </m.div>
      ) : null}
    </m.section>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ATMOSPHERE — one restrained light source (rationed blue when live)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function AtmosphereLight({
  active,
  reduce,
}: {
  active: boolean;
  reduce: boolean;
}) {
  // A soft top-anchored wash that gives the flat canvas depth and a sense of
  // place. When the record is genuinely live, the wash carries a faint rationed
  // blue (the success/live channel); otherwise it's a neutral lift. Pointer-
  // events-none and aria-hidden — pure atmosphere, never interactive.
  return (
    <m.div
      aria-hidden
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={
        reduce ? undefined : { duration: 1.0, ease: ANIMATIONS.ease.out }
      }
      className={cn(
        "pointer-events-none absolute -inset-x-8 -top-16 -z-10 h-[24rem]",
        "[mask-image:radial-gradient(60%_60%_at_30%_0%,black,transparent)]",
        active
          ? "bg-[radial-gradient(45%_60%_at_28%_0%,hsl(var(--success)/0.10),transparent_70%)]"
          : "bg-[radial-gradient(45%_60%_at_28%_0%,hsl(var(--foreground)/0.05),transparent_70%)]",
      )}
    />
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// GITHUB SHIP-SIGNAL — the sparse-state proof focal (and a quiet tile)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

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

function cadenceModel(stats: GitHubStats): CadenceModel {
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
              "w-full flex-1 rounded-[2px]",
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
  builder: PublicBuilder;
}) {
  const username = builder.githubUsername;
  const profileHref = username ? `https://github.com/${username}` : undefined;
  // Active weeks is a genuine RATIO (weeks shipped / window), so it reads as the
  // meter layout — the rest are counts on the default glass-panel split.
  const windowWeeks = cadence.weeks.length || 52;
  const activeRatio = windowWeeks > 0 ? cadence.activeWeeks / windowWeeks : 0;
  return (
    <BentoTile span={4} tall tone="raised" padding="lg" className="relative">
      <div className="flex flex-col">
        <p className="eyebrow">Ship signal</p>
        <Display as="h2" size="md" className="mt-2">
          {builder.name.split(/\s+/)[0]} ships, consistently.
        </Display>
        <p className="mt-2 max-w-[42ch] text-[15px] leading-7 text-foreground-secondary [text-wrap:pretty]">
          Public commit activity from connected sources — the work showing up
          before a single project is set public.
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
          counts are the glass-panel default (split × glass); active weeks is a
          ratio, so it reads as the meter layout — the showcase of the new card
          system, fed by real ship-signal. */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard label="commits this year" value={cadence.total} />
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
            <Button asChild variant="ghost" size="sm">
              <a href={profileHref} target="_blank" rel="noopener noreferrer">
                <Badge
                  variant="secondary"
                  appearance="ghost"
                  size="sm"
                  logo="github"
                  aria-hidden
                />
                @{username}
                <ArrowUpRight size={13} strokeWidth={2} aria-hidden />
              </a>
            </Button>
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

function VouchLedger({ vouches }: { vouches: PublicVouch[] }) {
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
          // Redeemed vouches (completedAt set) carry the quiet verified check.
          verified: Boolean(vouch.completedAt),
        };
      }),
    },
  ];
  return <ProofLedgerCard groups={groups} />;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// AGENT-READABLE — demoted supporting tile (never the bold signature here)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function AgentReadableTile({
  handle,
  token,
}: {
  handle: string;
  token?: string;
}) {
  const href = `/b/${handle}/json${
    token ? `?token=${encodeURIComponent(token)}` : ""
  }`;
  return (
    <BentoTile span={2} asChild interactive className="relative self-start">
      <a href={href} aria-label="Read this record as JSON or over MCP">
        <FileJson2
          size={56}
          strokeWidth={1}
          aria-hidden
          className="pointer-events-none absolute -bottom-3 -right-2 text-foreground/[0.05] transition-transform duration-200 ease-out group-hover:scale-105 group-focus-visible:scale-105 motion-reduce:transition-none"
        />
        <FileJson2
          size={20}
          strokeWidth={1.8}
          className="text-foreground-secondary"
          aria-hidden
        />
        <p className="mt-auto text-[14px] font-medium text-foreground">
          Agent-readable
        </p>
        <span className="mt-0.5 inline-flex items-center gap-1 text-[12px] text-foreground-tertiary">
          Read as JSON or over MCP
          <ArrowUpRight
            size={13}
            strokeWidth={1.8}
            aria-hidden
            className="transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-focus-visible:translate-x-0.5 group-focus-visible:-translate-y-0.5 motion-reduce:transition-none"
          />
        </span>
      </a>
    </BentoTile>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OWNER PUBLISH PROMPT — wired into the live body, client-gated on uid
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function OwnerPublishPrompt({
  builderUid,
  hasAnyProof,
}: {
  builderUid: string;
  hasAnyProof: boolean;
}) {
  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    let active = true;
    void import("firebase/auth")
      .then(({ getAuth, onAuthStateChanged }) => {
        const auth = getAuth();
        const unsub = onAuthStateChanged(auth, (user) => {
          if (active) {
            setIsOwner(user?.uid === builderUid);
          }
        });
        return unsub;
      })
      .catch(() => {
        // Firebase not initialized — stay hidden.
      });
    return () => {
      active = false;
    };
  }, [builderUid]);

  if (!isOwner) {
    return null;
  }

  return (
    <BentoTile span={4} tone="raised" padding="lg" className="relative">
      <p className="eyebrow">Only you can see this</p>
      <h2 className="mt-2 text-[20px] font-semibold tracking-tight text-foreground sm:text-[24px]">
        {hasAnyProof
          ? "Make your strongest work the first thing they see."
          : "Publish your first project to make this record undeniable."}
      </h2>
      <p className="mt-2 max-w-[52ch] text-[14px] leading-6 text-foreground-secondary [text-wrap:pretty]">
        A public project becomes the monumental focal at the top of this page —
        the proof a stranger reads in three seconds. Private projects and work
        entries stay private.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <Button asChild>
          <Link href="/app">Publish a project</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/app/settings">
            <Lock size={14} strokeWidth={1.8} aria-hidden />
            Visibility settings
          </Link>
        </Button>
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
        "group/proj contents",
        "[&>*]:cursor-pointer [&>*]:transition-[transform,box-shadow] [&>*]:duration-200 [&>*]:ease-out",
        "hover:[&>*]:-translate-y-1 hover:[&>*]:shadow-[0_6px_12px_rgba(0,0,0,0.06),0_26px_56px_-18px_rgba(0,0,0,0.28)]",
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
          ? "text-white/85 hover:text-white"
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
  builder: PublicBuilder;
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
    <div className="flex flex-wrap items-start gap-4 sm:gap-5">
      <Avatar src={builder.avatarUrl} name={builder.name} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Display
            as="h1"
            size="md"
            style={{ viewTransitionName: "vt-record-identity" }}
          >
            {formatDisplayName(builder.name)}
          </Display>
          <Badge variant="secondary" appearance="light" size="sm">
            {trackLabel}
          </Badge>
        </div>
        {oneLiner ? (
          <p className="mt-2.5 max-w-[44ch] text-[16px] leading-7 text-foreground-secondary [text-wrap:pretty]">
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
  const ring =
    "shadow-[0_2px_4px_rgba(0,0,0,0.05),0_10px_24px_-12px_rgba(0,0,0,0.20)] ring-1 ring-black/[0.06] dark:ring-white/[0.08]";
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
  initial: { opacity: 0, y: 14 },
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

function outboundLinks(builder: PublicBuilder): LinkTileData[] {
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

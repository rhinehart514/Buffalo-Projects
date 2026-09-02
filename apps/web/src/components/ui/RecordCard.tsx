"use client";

/**
 * RecordCard — the one shared project/evidence object.
 *
 * This is the keystone the launch depends on: a single artifact-agnostic
 * object that four surfaces (the public record `/b/[handle]`, the hub `/app`,
 * the landing composer, and the project page) all inherit, so the work-record
 * reads as ONE thing everywhere instead of the five+ divergent renders it is
 * re-implemented as today (ProjectRow, RecordBento's ProjectTile/FeaturedTile,
 * WorkspaceProjects' ProjectCard, FeaturedProjectProof, the inline staged-
 * project row in the landing composer).
 *
 * Register (decided 2026-06-16): a RecordCard is a CONTENT
 * OBJECT, so it lives in the Bento expressive register — it composes on
 * `BentoTile` for the layered-shadow + inset-highlight depth, never the flat
 * Surface/Card hairline doctrine. The `featured` variant is the one monumental
 * focal a surface owns (UXandIA Part 2/5): editorial Display-scale title, the
 * artifact filling the frame, `min-h-[22rem]` — the thing that looms while the
 * rest stays quiet.
 *
 * Status is NEUTRAL FACT only — live / public / private / agent-active /
 * last-shipped. No readiness/grade vocabulary ("Ready to send", "Needs proof",
 * "Weak evidence") ever crosses into this object; scoring a builder's work is
 * not ours to do.
 *
 * Depth opens IN PLACE (UXandIA Part 1.4): the disclosure is an
 * `aria-expanded` toggle that expands the card to a state-strip focal over
 * typed, dated evidence sections — never a forward-nav chevron to a sibling
 * page. The `mode` flip ('tend' | 'preview') is the same object showing its
 * edit affordances or its send-preview face.
 *
 * Artifact-agnostic: an evidence entry is a doc, a hardware photo, a civic
 * outcome, a commit, a release, a named witness — each carries its own kind so
 * non-code work renders with equal weight and never silently falls back to a
 * "file" glyph (the moat is artifact-agnosticism).
 *
 * No-filler: a section with nothing real to say renders as nothing, never as
 * system copy.
 */

import { AnimatePresence, m, useReducedMotion } from "motion/react";
import {
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
  useId,
  useState,
} from "react";

import { BentoTile } from "./Bento";
import { Display } from "./Display";
import { StatusGlyph } from "./StatusBadge";

import {
  Box,
  ChevronDown,
  GitCommitHorizontal,
  Globe,
  Image as ImageIcon,
  Link2,
  Rocket,
  ScrollText,
  UserRound,
  type LucideIcon,
} from "@/icons";
import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PUBLIC TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/** How prominent this object sits. `featured` is the one monumental focal. */
export type RecordCardVariant =
  | "featured"
  | "standard"
  | "compact-row"
  | "embedded";

/**
 * Neutral visibility/liveness FACTS — never a quality grade. These are the
 * only statuses RecordCard expresses; readiness/score vocabulary is banned.
 */
export type RecordCardStatus =
  | "live" // the work has a reachable live URL
  | "public" // visible to anyone
  | "private" // owner-only
  | "link-only" // visible to anyone with the link
  | "agent-active"; // an agent/source wrote to this record recently

/** The surface's edit-in-place face: tend its affordances, or preview the send. */
export type RecordCardMode = "tend" | "preview";

/**
 * Kind of a single evidence/work entry. Artifact-agnostic on purpose — code is
 * one kind among many, so non-code work (a doc, a hardware photo, a civic
 * outcome, a named witness) renders with equal weight and its own glyph.
 */
export type RecordEvidenceKind =
  | "commit"
  | "release"
  | "doc"
  | "link"
  | "image"
  | "hardware"
  | "outcome"
  | "witness";

export interface RecordEvidenceEntry {
  id: string;
  /** What the entry is — drives the glyph; never falls back to a "file" icon. */
  kind: RecordEvidenceKind;
  /** One-line statement of the entry (commit message, doc title, outcome…). */
  title: string;
  /** Optional fuller line. Rendered only when present (no-filler). */
  detail?: string;
  /** Human dated label ("2d ago", "Mar 25"). Rendered as provenance. */
  date?: string;
  /** Who/what produced it — actor + source provenance ("via buffalo push"). */
  provenance?: string;
  /** Optional deep link to the artifact itself. */
  href?: string;
}

/** Who owns the record + where this object's evidence flows from. */
export interface RecordProvenance {
  /** Display name of the builder who owns the record. */
  owner?: string;
  /** Owner avatar; falls back to a monogram of `owner`. */
  ownerAvatarUrl?: string;
  /** Primary source label ("GitHub", "MCP", "Manual"). */
  source?: string;
}

export interface RecordCardProps {
  // ── Identity ──────────────────────────────────────────────────────
  /** The work's title. Routed through Display at editorial scale on featured. */
  title: string;
  /**
   * The strongest claim / proof statement — the one line that argues the work
   * matters. Treated as a statement, not a data label.
   */
  claim?: string;
  /** Owner + source provenance for this object. */
  provenance?: RecordProvenance;

  // ── Artifact ──────────────────────────────────────────────────────
  /** Cover artifact. On `featured` it fills the frame behind a legibility scrim. */
  coverImageUrl?: string;

  // ── Evidence ──────────────────────────────────────────────────────
  /** The typed, dated evidence/work entries the expanded body reveals. */
  evidence?: RecordEvidenceEntry[];
  /**
   * Total evidence/source count, rendered as a confident figure. Distinct from
   * `evidence.length` so a caller can show "12 sources" while passing the most
   * recent few entries to the expansion.
   */
  evidenceCount?: number;
  /** Human label for when the work last shipped ("Shipped 2d ago"). */
  lastShipped?: string;
  /** Skills / tags read as inspectable signal, not chrome. */
  skills?: string[];

  // ── Neutral state ─────────────────────────────────────────────────
  /** Neutral visibility/liveness facts. Never a quality grade. */
  status?: RecordCardStatus[];

  // ── Mode + disclosure (edit-in-place; depth opens in place) ───────
  /** The edit-in-place face. Defaults to 'preview'. */
  mode?: RecordCardMode;
  /**
   * Controlled expanded state. When provided with `onToggle`, the caller owns
   * open/closed; otherwise RecordCard manages it internally.
   */
  open?: boolean;
  /** Called with the next open state when the disclosure is toggled. */
  onToggle?: (open: boolean) => void;
  /**
   * Default expanded state when uncontrolled. Ignored if `open` is provided.
   */
  defaultOpen?: boolean;

  // ── Composition ───────────────────────────────────────────────────
  variant?: RecordCardVariant;
  /**
   * The shared view-transition name (e.g. `vt-project-${id}`) so the
   * project→detail and composer→/join morphs can't be forgotten by a caller.
   */
  viewTransitionName?: string;
  /** Owner-facing affordances rendered in the header action slot (tend mode). */
  actions?: ReactNode;
  /** Tend-mode editor body the caller injects into the expanded region. */
  tendBody?: ReactNode;

  // ── Render states (the matrix) ────────────────────────────────────
  /**
   * Whole-tile interactive: the card gains the shared hover-lift, the one
   * rationed-blue `--ring` focus-visible ring, and a momentary active press —
   * all settling (no loop), all reduced-motion-guarded — routed through
   * `BentoTile`'s interactive variant. Use when the tile itself is the target
   * (e.g. it opens a project). The in-place disclosure toggle keeps its own
   * `focus-blue` regardless, so an expandable card stays keyboard-operable.
   */
  interactive?: boolean;
  loading?: boolean;
  disabled?: boolean;
  /** Honest empty composition — caller passes its own monumental invitation. */
  empty?: ReactNode;
  /** A source/cover that failed to fetch; caller may pass copy. */
  error?: ReactNode;

  className?: string;
  style?: CSSProperties;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STATUS — neutral facts only
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const STATUS_LABEL: Record<RecordCardStatus, string> = {
  live: "Live",
  public: "Public",
  private: "Private",
  "link-only": "Link-only",
  "agent-active": "Agent active",
};

// Maps a neutral status to the calm StatusGlyph tone. `live`/`agent-active` get
// the rationed-blue (success channel = brand blue) light; visibility facts stay
// neutral so blue reads loud only when something is genuinely live.
const STATUS_TONE = {
  live: "live",
  public: "idle",
  private: "idle",
  "link-only": "idle",
  "agent-active": "live",
} as const;

function StatusStrip({
  status,
  lastShipped,
  onMedia,
}: {
  status?: RecordCardStatus[];
  lastShipped?: string;
  onMedia?: boolean;
}) {
  if ((!status || status.length === 0) && !lastShipped) {
    return null;
  }
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px]",
        onMedia ? "text-white/80" : "text-foreground-secondary",
      )}
    >
      {status?.map((s) => (
        <span key={s} className="inline-flex items-center gap-1.5">
          <StatusGlyph
            status={STATUS_TONE[s]}
            size="sm"
            className={
              onMedia && STATUS_TONE[s] === "idle" ? "text-white/55" : undefined
            }
          />
          {STATUS_LABEL[s]}
        </span>
      ))}
      {lastShipped ? (
        <span
          className={onMedia ? "text-white/65" : "text-foreground-tertiary"}
        >
          {lastShipped}
        </span>
      ) : null}
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EVIDENCE — artifact-agnostic, typed glyph per kind (never a file fallback)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const EVIDENCE_ICON: Record<RecordEvidenceKind, LucideIcon> = {
  commit: GitCommitHorizontal,
  release: Rocket,
  doc: ScrollText,
  link: Link2,
  image: ImageIcon,
  hardware: Box,
  outcome: Globe,
  witness: UserRound,
};

const EVIDENCE_KIND_LABEL: Record<RecordEvidenceKind, string> = {
  commit: "Commit",
  release: "Release",
  doc: "Doc",
  link: "Link",
  image: "Image",
  hardware: "Hardware",
  outcome: "Outcome",
  witness: "Witness",
};

function EvidenceItem({ entry }: { entry: RecordEvidenceEntry }) {
  const Icon = EVIDENCE_ICON[entry.kind];
  const Wrapper = entry.href ? "a" : "div";
  return (
    <Wrapper
      {...(entry.href
        ? { href: entry.href, target: "_blank", rel: "noopener noreferrer" }
        : {})}
      className={cn(
        "group/ev flex items-start gap-3 rounded-panel px-2.5 py-2.5 text-left",
        entry.href &&
          "transition-colors duration-150 hover:bg-muted/45 focus-visible:bg-muted/45 active:bg-muted/60 focus-blue",
      )}
    >
      <span
        aria-hidden
        className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-control border border-border bg-muted/45 text-foreground-secondary [&_svg]:size-3.5"
      >
        <Icon strokeWidth={1.8} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-[13px] font-medium leading-snug text-foreground">
            {entry.title}
          </span>
          {entry.date ? (
            <span className="text-[11px] tabular-nums text-foreground-tertiary">
              {entry.date}
            </span>
          ) : null}
        </span>
        {entry.detail ? (
          <span className="mt-0.5 block text-[12px] leading-5 text-foreground-secondary [text-wrap:pretty]">
            {entry.detail}
          </span>
        ) : null}
        {entry.provenance ? (
          <span className="mt-1 block text-[11px] text-foreground-tertiary">
            {EVIDENCE_KIND_LABEL[entry.kind]} · {entry.provenance}
          </span>
        ) : null}
      </span>
    </Wrapper>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// AVATAR / MONOGRAM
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

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// EXPANDED REGION — the in-place disclosure (depth opens here, no teleport)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function ExpandedRegion({
  id,
  evidence,
  evidenceCount,
  mode,
  tendBody,
  reduce,
}: {
  id: string;
  evidence?: RecordEvidenceEntry[];
  evidenceCount?: number;
  mode: RecordCardMode;
  tendBody?: ReactNode;
  reduce: boolean;
}) {
  const count =
    typeof evidenceCount === "number" ? evidenceCount : (evidence?.length ?? 0);
  // The state-strip focal that crowns the typed dated sections below it.
  return (
    <m.div
      id={id}
      key="expanded"
      role="region"
      // Name the region landmark so axe doesn't flag an unnamed region; the
      // disclosure toggle already points aria-controls here.
      aria-label="Work record"
      // Height/opacity reveal keeps the same object in place while its evidence
      // settles below the header. It deliberately avoids scale/layout
      // transforms, which would distort text and media during disclosure.
      initial={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, height: "auto" }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
      transition={
        reduce
          ? { duration: 0 }
          : {
              height: ANIMATIONS.transition.card,
              opacity: ANIMATIONS.transition.micro,
            }
      }
      layout={reduce ? false : "position"}
      className="overflow-hidden"
    >
      <div className="mt-4 border-t border-border pt-4">
        {/* State-strip focal — one confident figure crowns the sections. The
            last-shipped fact stays in the header (persistent at a glance), so
            it isn't restated here to avoid duplicating it on an open card. */}
        {count > 0 ? (
          <div>
            <p className="text-[26px] font-semibold leading-none text-foreground tabular-nums">
              {count}
            </p>
            <p className="mt-1 text-[11px] uppercase tracking-wide text-foreground-tertiary">
              {count === 1 ? "Source" : "Sources"}
            </p>
          </div>
        ) : null}

        {/* Typed dated evidence sections. No-filler: render nothing if empty. */}
        {evidence && evidence.length > 0 ? (
          <div className="mt-4 flex flex-col gap-0.5">
            <p className="eyebrow-strong mb-1">Work record</p>
            {evidence.map((entry) => (
              <EvidenceItem key={entry.id} entry={entry} />
            ))}
          </div>
        ) : null}

        {/* Tend-mode editor body the caller injects. */}
        {mode === "tend" && tendBody ? (
          <div className="mt-4">{tendBody}</div>
        ) : null}
      </div>
    </m.div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// DISCLOSURE TOGGLE — aria-expanded, never a forward-nav chevron
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function DisclosureToggle({
  expanded,
  onToggle,
  controls,
  onMedia,
  label,
  disabled,
}: {
  expanded: boolean;
  onToggle: () => void;
  controls: string;
  onMedia?: boolean;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-expanded={expanded}
      aria-controls={controls}
      data-expanded={expanded || undefined}
      className={cn(
        "inline-flex h-11 items-center gap-1.5 rounded-control px-2 text-[13px] font-medium focus-blue",
        "transition-colors duration-150",
        "disabled:pointer-events-none disabled:opacity-55",
        onMedia
          ? expanded
            ? "bg-white/15 text-white"
            : "text-white/80 hover:bg-white/10 hover:text-white active:text-white/90"
          : expanded
            ? "bg-muted/60 text-foreground ring-1 ring-border"
            : "text-foreground-secondary hover:bg-muted/45 hover:text-foreground active:text-foreground/80",
      )}
    >
      {expanded ? "Hide work" : label}
      <ChevronDown
        size={15}
        strokeWidth={2}
        aria-hidden
        className={cn(
          "transition-transform duration-200 ease-out motion-reduce:transition-none",
          expanded && "rotate-180",
        )}
      />
    </button>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// RECORDCARD
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function RecordCard({
  title,
  claim,
  provenance,
  coverImageUrl,
  evidence,
  evidenceCount,
  lastShipped,
  skills,
  status,
  mode = "preview",
  open,
  onToggle,
  defaultOpen = false,
  variant = "standard",
  viewTransitionName,
  actions,
  tendBody,
  interactive = false,
  loading = false,
  disabled = false,
  empty,
  error,
  className,
  style,
}: RecordCardProps) {
  const reduce = useReducedMotion() ?? false;
  const reactId = useId();
  const regionId = `recordcard-panel-${reactId}`;

  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isControlled = open !== undefined;
  const expanded = isControlled ? open : internalOpen;

  const handleToggle = () => {
    const next = !expanded;
    if (!isControlled) {
      setInternalOpen(next);
    }
    onToggle?.(next);
  };

  const featured = variant === "featured";
  const compact = variant === "compact-row";
  const embedded = variant === "embedded";
  const hasCover = Boolean(coverImageUrl);
  // On featured the cover fills the frame; the header text sits on the scrim.
  const onMedia = featured && hasCover;

  // The expanded body is meaningful only when there is something to disclose.
  const hasDisclosure =
    !compact &&
    !loading &&
    !empty &&
    ((evidence && evidence.length > 0) ||
      (typeof evidenceCount === "number" && evidenceCount > 0) ||
      (mode === "tend" && Boolean(tendBody)));

  const bentoStyle: CSSProperties = {
    ...(viewTransitionName ? { viewTransitionName } : {}),
    ...style,
  };

  // ── Shared visual contract via BentoTile (the expressive register) ──
  const tone = onMedia ? "media" : featured ? "raised" : "panel";
  // Whole-tile interactivity (hover-lift + `--ring` focus + active press)
  // routes through BentoTile's interactive variant — but never while disabled,
  // loading, or showing the empty/error face (no lift on a non-target).
  const tileInteractive =
    interactive && !disabled && !loading && !empty && !error;
  const sharedTileProps = {
    span: (featured ? 4 : compact ? 2 : 1) as 1 | 2 | 3 | 4,
    tall: featured && !compact,
    tone: embedded ? ("bare" as const) : tone,
    padding: onMedia ? "none" : compact ? "sm" : featured ? "lg" : "md",
    interactive: tileInteractive || undefined,
    "aria-disabled": disabled || undefined,
    "aria-busy": loading || undefined,
    "data-expanded": hasDisclosure && expanded ? "true" : undefined,
    className: cn(
      "group/record relative",
      disabled && "pointer-events-none opacity-55",
      hasDisclosure &&
        expanded &&
        "after:pointer-events-none after:absolute after:inset-y-3 after:left-0 after:w-0.5 after:rounded-r-full after:bg-ring after:content-['']",
      className,
    ),
    style: bentoStyle,
  } satisfies ComponentProps<typeof BentoTile>;

  // ── State: error ────────────────────────────────────────────────
  if (error) {
    return (
      <BentoTile {...sharedTileProps} tone="panel">
        <div className="flex flex-col gap-1">
          <p className="text-[13px] font-medium text-foreground">{title}</p>
          <p className="text-[12px] leading-5 text-foreground-secondary">
            {error}
          </p>
        </div>
      </BentoTile>
    );
  }

  // ── State: loading (compose Skeleton-grade placeholders) ────────────
  if (loading) {
    return (
      <BentoTile {...sharedTileProps} tone={onMedia ? "panel" : tone}>
        <div className="flex flex-col gap-3" role="status" aria-busy>
          <div className="h-3 w-20 rounded bg-muted/70" />
          <div
            className={cn(
              "rounded bg-muted/70",
              featured ? "h-9 w-3/4" : "h-5 w-2/3",
            )}
          />
          <div className="h-3 w-full rounded bg-muted/55" />
          <div className="h-3 w-1/2 rounded bg-muted/55" />
          <span className="sr-only">Loading work…</span>
        </div>
      </BentoTile>
    );
  }

  // ── State: empty (caller owns the honest, monumental invitation) ────
  if (empty) {
    return <BentoTile {...sharedTileProps}>{empty}</BentoTile>;
  }

  // ── Compact row — dense-list register; no cover, no disclosure ──────
  if (compact) {
    return (
      <BentoTile {...sharedTileProps}>
        <div className="flex min-w-0 items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-semibold leading-snug text-foreground">
              {title}
            </p>
            {claim ? (
              <p className="mt-0.5 truncate text-[12px] text-foreground-secondary">
                {claim}
              </p>
            ) : null}
          </div>
          <StatusStrip status={status} lastShipped={lastShipped} />
          {actions ? <div className="shrink-0">{actions}</div> : null}
        </div>
      </BentoTile>
    );
  }

  // ── The header — identity, claim, status, provenance ────────────────
  const header = (
    <div className={cn("relative flex flex-col", onMedia && "mt-auto")}>
      {/* Eyebrow only on featured (the focal earns it); on media it's white. */}
      {featured ? (
        <p className={cn("eyebrow", onMedia && "text-white/70")}>
          Featured work
        </p>
      ) : null}

      {/* Title — editorial Display scale on featured, snug heading otherwise. */}
      {featured ? (
        <Display
          as="h2"
          size="md"
          className={cn("mt-2", onMedia && "text-white")}
        >
          {title}
        </Display>
      ) : (
        <h3 className="text-[16px] font-semibold leading-snug tracking-normal text-foreground">
          {title}
        </h3>
      )}

      {/* Claim — treated as a statement, not a data label. No-filler. */}
      {claim ? (
        <p
          className={cn(
            "leading-7 [text-wrap:pretty]",
            featured ? "mt-2 text-[15px]" : "mt-1.5 text-[13px] leading-6",
            onMedia
              ? "max-w-[640px] text-white/85"
              : "text-foreground-secondary",
          )}
        >
          {claim}
        </p>
      ) : null}

      {/* Skills — inspectable signal, quiet line (not a chip-soup of equals). */}
      {skills && skills.length > 0 ? (
        <p
          className={cn(
            "mt-2.5 text-[12px]",
            onMedia ? "text-white/70" : "text-foreground-tertiary",
          )}
        >
          {skills.slice(0, 4).join(" · ")}
        </p>
      ) : null}

      {/* Status + last-shipped — neutral facts. */}
      <div className="mt-3">
        <StatusStrip
          status={status}
          lastShipped={lastShipped}
          onMedia={onMedia}
        />
      </div>
    </div>
  );

  // ── Provenance + disclosure footer ──────────────────────────────────
  const footer = (
    <div
      className={cn(
        "mt-4 flex flex-wrap items-center gap-3",
        provenance?.owner ? "justify-between" : "justify-end",
        onMedia && "px-0",
      )}
    >
      {provenance?.owner ? (
        <span
          className={cn(
            "inline-flex items-center gap-2 text-[12px]",
            onMedia ? "text-white/75" : "text-foreground-secondary",
          )}
        >
          {provenance.ownerAvatarUrl ? (
            <img
              src={provenance.ownerAvatarUrl}
              alt=""
              loading="lazy"
              decoding="async"
              className="size-5 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span
              aria-hidden
              className={cn(
                "flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold",
                onMedia
                  ? "bg-white/15 text-white"
                  : "bg-muted text-foreground-secondary",
              )}
            >
              {monogram(provenance.owner)}
            </span>
          )}
          {provenance.owner}
          {provenance.source ? (
            <span
              className={onMedia ? "text-white/55" : "text-foreground-tertiary"}
            >
              · {provenance.source}
            </span>
          ) : null}
        </span>
      ) : null}

      <div className="flex items-center gap-1.5">
        {mode === "tend" && actions ? actions : null}
        {hasDisclosure ? (
          <DisclosureToggle
            expanded={expanded}
            onToggle={handleToggle}
            controls={regionId}
            onMedia={onMedia}
            label={mode === "tend" ? "Tend work" : "Inspect work"}
            disabled={disabled}
          />
        ) : null}
      </div>
    </div>
  );

  // ── Cover (featured + media) ────────────────────────────────────────
  const cover = onMedia ? (
    <>
      <img
        src={coverImageUrl}
        alt=""
        loading="lazy"
        decoding="async"
        className="absolute inset-0 size-full object-cover"
      />
      {/* Legibility scrim — functional overlay, not decoration. */}
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-2/3 bg-[linear-gradient(180deg,transparent_0%,rgb(0_0_0/0.82)_100%)]"
      />
    </>
  ) : null;

  // The expanded region lives outside the media scrim (on its own panel) so the
  // typed sections stay legible even when the header sits on a dark cover.
  const disclosure = hasDisclosure ? (
    <AnimatePresence initial={false}>
      {expanded ? (
        <ExpandedRegion
          id={regionId}
          evidence={evidence}
          evidenceCount={evidenceCount}
          mode={mode}
          tendBody={tendBody}
          reduce={reduce}
        />
      ) : null}
    </AnimatePresence>
  ) : null;

  return (
    <BentoTile {...sharedTileProps} asChild>
      <m.div layout={reduce ? false : "position"}>
        {onMedia ? (
          <>
            {cover}
            <div className="relative flex min-h-[22rem] flex-col p-6">
              {header}
              {footer}
              {/* On media the disclosure panel drops below the scrimmed header
                  on a solid backplate so the typed sections stay legible. */}
              {disclosure ? (
                <div className="mt-4 rounded-card bg-card p-5 text-foreground">
                  {disclosure}
                </div>
              ) : null}
            </div>
          </>
        ) : (
          <>
            {header}
            {footer}
            {disclosure}
          </>
        )}
      </m.div>
    </BentoTile>
  );
}

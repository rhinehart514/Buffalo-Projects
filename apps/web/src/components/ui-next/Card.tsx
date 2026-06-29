/**
 * Card - bounded content objects for proof, coaching, and workspace lists.
 *
 * Use Card when the boundary itself carries meaning: one project, one evidence
 * object, one coach note, one warning, one repeated row group. Prefer Surface
 * for app shells and broad layout panels.
 */

"use client";

import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { m, useReducedMotion } from "framer-motion";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";

const cardVariants = cva(
  [
    // Glass inspectable object (design POV: "applied AI lab, in glass — kept
    // DARK"). This OVERRIDES the old "never glass on cards, glass only on
    // Material chrome" rule: glass now goes on the Card surface too. The
    // `.glass-surface` utility carries the frosted register — faint white
    // fill, hairline white border, neumorphic inset top-highlight + soft
    // float-shadow — built on the `--glass-fill` / `--glass-border` tokens
    // (so it inherits the high-contrast / e-ink opaque-step overrides for
    // free). Per-variant classes below only tune the border weight / tint;
    // they no longer re-roll raw bg/blur/shadow. The primitive keeps its own
    // radius + padding. Calm motion: color/border/opacity only, no transform.
    "group/card glass-surface relative overflow-hidden text-card-foreground",
    "transition-[background-color,border-color,opacity] duration-150",
    // The one focus-ring law: container focus routes through `--ring`.
    "focus-ring-within",
  ],
  {
    variants: {
      variant: {
        // All variants sit on the shared `.glass-surface` base. Variants only
        // re-tint the hairline border or drop the fill back to transparent
        // (for quiet/note registers); they never re-roll the glass.
        default: "",
        panel: "",
        // Elevation steps come from a brighter hairline, not a shadow.
        raised: "border-[hsl(var(--glass-border-hover))]",
        // Evidence/proof objects: weight comes from a brighter hairline,
        // not a gray fill or shadow.
        evidence: "border-[hsl(var(--glass-border-hover))]",
        // Quiet registers drop the frosted fill back to transparent so they
        // read as annotations, not objects — the hairline still carries them.
        note: "bg-transparent text-muted-foreground",
        warning: "border-warning/30 bg-transparent",
        success: "border-success/30 bg-transparent",
        interactive:
          "cursor-pointer hover:border-[hsl(var(--glass-border-hover))] hover:bg-muted/20",

        // Proof object: the inspectable, vouched-for record. The strongest
        // hairline so a verified proof card reads as the most authoritative
        // object in a list — by border weight + glass, not by shadow.
        proof: "border-[hsl(var(--glass-border-strong))]",

        // Compatibility aliases from the previous Card API.
        elevated: "border-[hsl(var(--glass-border-hover))]",
        minimal: "bg-transparent",
        ghost:
          "border-transparent bg-transparent shadow-none backdrop-blur-none",
        outline: "bg-transparent",
        feature: "border-[hsl(var(--glass-border-hover))]",
        light: "text-card-foreground",
      },
      padding: {
        none: "p-0",
        xs: "p-3",
        sm: "p-4",
        md: "p-5",
        lg: "p-6",
        xl: "p-7",
      },
      radius: {
        sm: "rounded-input",
        md: "rounded-panel",
        lg: "rounded-card",
        xl: "rounded-shell",
      },
      selected: {
        // Selection shares the one rationed-blue token (`--ring`).
        true: "border-border-hover ring-1 ring-ring/40",
      },
      disabled: {
        true: "pointer-events-none opacity-55",
      },
    },
    defaultVariants: {
      variant: "default",
      padding: "md",
      radius: "lg",
    },
  },
);

export interface CardProps
  extends
    Omit<
      ComponentPropsWithoutRef<"div">,
      "onDrag" | "onDragStart" | "onDragEnd"
    >,
    VariantProps<typeof cardVariants> {
  animated?: boolean;
  asChild?: never;
}

export function Card({
  variant = "default",
  padding = "md",
  radius = "lg",
  selected,
  disabled,
  animated = false,
  className,
  children,
  ...props
}: CardProps) {
  const { onAnimationStart: _onAnimationStart, ...motionSafeProps } = props;
  const reduce = useReducedMotion() ?? false;
  // Calm entrance only. No hover lift / press scale — per §1 a Card changes
  // background/border/opacity, never transform. Interactive press feedback is
  // the background-darken on the `interactive` variant, not a motion bounce.
  // The `enter` token carries its own transition; `.resolve` picks the
  // opacity-only path under prefers-reduced-motion (blur is neither transform
  // nor layout, so the global MotionConfig can't strip it — the token must).
  const animationProps = animated
    ? {
        variants: ANIMATIONS.enter.resolve(reduce),
        initial: "initial" as const,
        animate: "animate" as const,
      }
    : {};

  if (animated) {
    return (
      <m.div
        data-slot="card"
        aria-disabled={disabled || undefined}
        className={cn(
          cardVariants({ variant, padding, radius, selected, disabled }),
          className,
        )}
        {...animationProps}
        {...motionSafeProps}
      >
        {children}
      </m.div>
    );
  }

  return (
    <div
      data-slot="card"
      aria-disabled={disabled || undefined}
      className={cn(
        cardVariants({ variant, padding, radius, selected, disabled }),
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export interface CardLinkProps
  extends
    Omit<ComponentPropsWithoutRef<"a">, "onDrag" | "onDragStart" | "onDragEnd">,
    VariantProps<typeof cardVariants> {
  selected?: boolean;
  disabled?: boolean;
  asChild?: boolean;
}

export function CardLink({
  variant = "interactive",
  padding = "sm",
  radius = "lg",
  selected,
  disabled,
  asChild = false,
  className,
  children,
  ...props
}: CardLinkProps) {
  const Comp = asChild ? Slot : "a";

  return (
    <Comp
      data-slot="card-link"
      aria-disabled={disabled || undefined}
      className={cn(
        cardVariants({ variant, padding, radius, selected, disabled }),
        "block no-underline",
        "focus-blue",
        className,
      )}
      {...props}
    >
      {children}
    </Comp>
  );
}

export interface CardButtonProps
  extends
    Omit<
      ComponentPropsWithoutRef<"button">,
      "onDrag" | "onDragStart" | "onDragEnd"
    >,
    VariantProps<typeof cardVariants> {
  selected?: boolean;
  disabled?: boolean;
}

export function CardButton({
  variant = "interactive",
  padding = "sm",
  radius = "lg",
  selected,
  disabled,
  type = "button",
  className,
  children,
  ...props
}: CardButtonProps) {
  return (
    <button
      data-slot="card-button"
      type={type}
      disabled={disabled}
      className={cn(
        cardVariants({ variant, padding, radius, selected, disabled }),
        "block w-full text-left focus-blue",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function CardHeader({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn("mb-4 flex flex-col gap-1.5", className)}
      {...props}
    >
      {children}
    </div>
  );
}

interface CardTitleProps extends ComponentPropsWithoutRef<"h3"> {
  as?: "h1" | "h2" | "h3" | "h4";
}

export function CardTitle({
  as: Component = "h3",
  className,
  children,
  ...props
}: CardTitleProps) {
  return (
    <Component
      data-slot="card-title"
      className={cn(
        "text-base font-semibold leading-snug tracking-normal text-foreground",
        className,
      )}
      {...props}
    >
      {children}
    </Component>
  );
}

export function CardDescription({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<"p">) {
  return (
    <p
      data-slot="card-description"
      className={cn("text-sm leading-6 text-foreground-secondary", className)}
      {...props}
    >
      {children}
    </p>
  );
}

export function CardContent({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("flex flex-col gap-4", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardFooter({
  className,
  children,
  ...props
}: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn("mt-5 flex flex-wrap items-center gap-2", className)}
      {...props}
    >
      {children}
    </div>
  );
}

export interface CardMetaProps extends ComponentPropsWithoutRef<"p"> {
  children: ReactNode;
}

export function CardMeta({ className, children, ...props }: CardMetaProps) {
  return (
    <p
      data-slot="card-meta"
      className={cn("eyebrow-strong", className)}
      {...props}
    >
      {children}
    </p>
  );
}

interface ChoiceCardProps extends Omit<
  ComponentPropsWithoutRef<"button">,
  "title"
> {
  selected?: boolean;
  title: ReactNode;
  description?: ReactNode;
  indicatorPosition?: "start" | "end";
  indicatorVariant?: "radio" | "checkbox";
}

export function ChoiceCard({
  selected = false,
  title,
  description,
  indicatorPosition = "start",
  indicatorVariant = "radio",
  type = "button",
  className,
  children,
  ...props
}: ChoiceCardProps) {
  const indicator = (
    <span
      aria-hidden
      className={cn(
        "mt-1 flex shrink-0 items-center justify-center border transition-colors",
        indicatorVariant === "checkbox"
          ? "size-4 rounded"
          : "size-3 rounded-full",
        selected
          ? "border-foreground bg-foreground"
          : "border-foreground-secondary",
        indicatorPosition === "end" && "mt-0",
      )}
    >
      {selected && indicatorVariant === "checkbox" && (
        <span className="size-1.5 rounded-sm bg-background" />
      )}
    </span>
  );

  return (
    <button
      data-slot="choice-card"
      data-selected={selected || undefined}
      type={type}
      className={cn(
        "flex w-full rounded-panel border px-4 py-3 text-left transition-[background-color,border-color,color,box-shadow,opacity] duration-150",
        "focus-blue",
        indicatorPosition === "end"
          ? "items-center justify-between gap-3"
          : "items-start gap-3",
        selected
          ? "border-success/45 bg-transparent text-foreground"
          : "border-border bg-transparent text-foreground-secondary hover:border-border-hover hover:text-foreground",
        className,
      )}
      {...props}
    >
      {indicatorPosition === "start" && indicator}
      <span className="min-w-0">
        <span className="block text-[14px] font-semibold text-foreground">
          {title}
        </span>
        {description && (
          <span className="mt-0.5 block text-[13px] leading-5 text-foreground-secondary">
            {description}
          </span>
        )}
        {children}
      </span>
      {indicatorPosition === "end" && indicator}
    </button>
  );
}

/* -------------------------------------------------------------------------- *
 * Researched layouts — real, composable card shapes so surfaces stop
 * hand-coding cards. Each is built from the existing Card parts on the glass
 * register: faint frosted fill, hairline white border, NO status dots, blue
 * only as glow (active-tab underline, avatar ring), never as a fill. They are
 * additive — no existing variant is removed and the Card API is untouched.
 * -------------------------------------------------------------------------- */

/** One frosted-glass pill: faint fill, hairline border, NO status dot. */
export interface CardChipProps extends ComponentPropsWithoutRef<"span"> {
  /** Secondary chips read muted; primary chips sit slightly brighter. */
  tone?: "primary" | "secondary";
}

export function CardChip({
  tone = "secondary",
  className,
  children,
  ...props
}: CardChipProps) {
  return (
    <span
      data-slot="card-chip"
      className={cn(
        "glass-surface inline-flex items-center rounded-full px-2.5 py-0.5 text-xs leading-5 backdrop-blur-none",
        tone === "primary" ? "text-foreground" : "text-foreground-secondary",
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}

/**
 * RecordCard — avatar-anchored identity header + tab-switched body.
 *
 * The builder's record home: a centered avatar + name + role/handle identity
 * block, a wrapping chip row of skills/interests, then a hairline-underline
 * tab strip (Work / Vouches / About) over the selected panel. Tabs are
 * controlled by the caller (it owns the active key + panel content) so this
 * stays a pure layout. Blue appears only as the active-tab underline glow.
 */
export interface RecordCardTab {
  key: string;
  label: ReactNode;
}

export interface RecordCardProps extends Omit<
  CardProps,
  "title" | "children" | "role"
> {
  avatar: ReactNode;
  name: ReactNode;
  /** One-line role/handle, e.g. "Product Designer · jacobrhinehart". */
  role?: ReactNode;
  /** Inline meta pairs, hairline-divided, e.g. ["Buffalo, NY", "Member since 2024"]. */
  meta?: ReactNode[];
  /** Skill/interest chips. Pass CardChip nodes, or strings (rendered as chips). */
  chips?: ReactNode;
  tabs: RecordCardTab[];
  activeTab: string;
  onTabChange?: (key: string) => void;
  /** Panel content for the active tab. */
  children?: ReactNode;
  /** Optional right-aligned footer action ("View full record →"). */
  footer?: ReactNode;
}

export function RecordCard({
  avatar,
  name,
  role,
  meta,
  chips,
  tabs,
  activeTab,
  onTabChange,
  children,
  footer,
  variant = "proof",
  padding = "lg",
  radius = "lg",
  className,
  ...props
}: RecordCardProps) {
  return (
    <Card
      variant={variant}
      padding={padding}
      radius={radius}
      className={className}
      {...props}
    >
      <CardHeader className="mb-3 items-center text-center">
        <span
          data-slot="record-avatar"
          className={cn(
            "glass-surface mx-auto flex size-16 items-center justify-center overflow-hidden rounded-full backdrop-blur-none",
            "ring-0 transition-shadow duration-200 group-hover/card:shadow-[0_0_16px_hsl(var(--ring)/0.22)]",
          )}
        >
          {avatar}
        </span>
        <CardTitle className="mt-3 text-lg">{name}</CardTitle>
        {role && (
          <CardDescription className="text-foreground-secondary">
            {role}
          </CardDescription>
        )}
        {meta && meta.length > 0 && (
          <p className="mt-0.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            {meta.map((item, i) => (
              <span key={i} className="inline-flex items-center gap-2">
                {i > 0 && (
                  <span
                    aria-hidden
                    className="h-3 w-px bg-[hsl(var(--glass-border))]"
                  />
                )}
                {item}
              </span>
            ))}
          </p>
        )}
      </CardHeader>

      {chips && (
        <div className="mb-4 flex flex-wrap justify-center gap-1.5">
          {chips}
        </div>
      )}

      <CardContent className="gap-0">
        <div
          role="tablist"
          className="flex items-center gap-4 border-b border-[hsl(var(--glass-border))]"
        >
          {tabs.map((tab) => {
            const active = tab.key === activeTab;
            return (
              <button
                key={tab.key}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onTabChange?.(tab.key)}
                className={cn(
                  "focus-blue relative -mb-px border-b-2 px-0.5 pb-2 text-sm transition-colors duration-150",
                  active
                    ? "border-[hsl(var(--ring))] text-foreground [box-shadow:0_2px_12px_-4px_hsl(var(--ring)/0.5)]"
                    : "border-transparent text-foreground-secondary hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <div data-slot="record-panel" className="pt-4">
          {children}
        </div>
      </CardContent>

      {footer && <CardFooter className="justify-end">{footer}</CardFooter>}
    </Card>
  );
}

/**
 * ProofCard — leading source-icon column + title-path / description /
 * fact-row footer. One quiet inspectable piece of evidence: where it came
 * from (the glass source tile), what it is (owner/project path + description),
 * and the proof facts (skill marker, count, last-touched). The "Verified" chip
 * renders only when `verified` is set — capability-honest, never decorative.
 */
export interface ProofCardProps extends Omit<CardProps, "title" | "children"> {
  /** Source glyph (GitHub mark, terminal, AI-tool icon). */
  sourceIcon: ReactNode;
  /** Muted owner segment, e.g. "jacobrhinehart". */
  owner?: ReactNode;
  /** Foreground project/title segment. */
  title: ReactNode;
  verified?: boolean;
  description?: ReactNode;
  /** Inline fact items for the footer (skill marker, counts). */
  facts?: ReactNode;
  /** Right-pushed timestamp, e.g. "Updated 6h ago". */
  timestamp?: ReactNode;
  /** Optional far-right activity trend (sparkline). */
  trend?: ReactNode;
}

export function ProofCard({
  sourceIcon,
  owner,
  title,
  verified = false,
  description,
  facts,
  timestamp,
  trend,
  variant = "evidence",
  padding = "md",
  radius = "lg",
  className,
  ...props
}: ProofCardProps) {
  return (
    <Card
      variant={variant}
      padding={padding}
      radius={radius}
      className={className}
      {...props}
    >
      <div className="flex gap-3.5">
        {/* source mark — a quiet faint tile, no hairline box to count */}
        <span
          data-slot="proof-source"
          className="flex size-9 shrink-0 items-center justify-center rounded-input bg-foreground/[0.05] text-foreground-secondary"
        >
          {sourceIcon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="min-w-0 truncate text-sm">
              {owner && (
                <span className="text-muted-foreground">{owner} / </span>
              )}
              <span className="font-semibold text-foreground">{title}</span>
            </p>
            {/* verified = one quiet check glyph, not a bordered chip */}
            {verified && (
              <CheckGlyph className="size-3.5 shrink-0 text-success" />
            )}
          </div>
          {description && (
            <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-foreground-secondary">
              {description}
            </p>
          )}
          {(facts || timestamp || trend) && (
            <div className="mt-3.5 flex items-center gap-3 text-xs text-muted-foreground">
              {facts ? <span key="facts">{facts}</span> : null}
              {timestamp ? (
                <span key="timestamp" className="ml-auto">
                  {timestamp}
                </span>
              ) : null}
              {trend ? (
                <span key="trend" className={cn(timestamp ? "" : "ml-auto")}>
                  {trend}
                </span>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

/**
 * StatCard — eyebrow label / monumental number / inline delta + baseline
 * sparkline. The single focal the design POV demands: one giant Geist number
 * on frosted glass, the delta showing movement, blue reserved for the
 * sparkline stroke glow. Tiles cleanly in a 3-up grid.
 */
export interface StatCardProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "children"
> {
  /** Eyebrow label, e.g. "MILESTONES SHIPPED". */
  label: ReactNode;
  value: ReactNode;
  /** Small muted unit/suffix after the number, e.g. "%" or "/6". */
  suffix?: ReactNode;
  /** One quiet supporting line, e.g. "+2 this week". */
  delta?: ReactNode;
  /** "up" tints the delta soft success; "muted" keeps it neutral. */
  deltaTone?: "up" | "muted";
  /** 0–1 fill for the `meter` and `ring` layouts (ratio stats). */
  progress?: number;
  /** Top-right ghost action (icon button / menu) — stacked layout. */
  action?: ReactNode;
  /**
   * The ARRANGEMENT of the value — genuinely different layouts, not styles:
   *  - "stacked" label on top, monumental number, one quiet line below (counts)
   *  - "split"   a row — label + line on the left, the big number pinned right
   *  - "meter"   number + a horizontal progress bar that shows the ratio
   *  - "ring"    a radial progress dial with the number inside it, label beside
   */
  layout?: "stacked" | "split" | "meter" | "ring";
  /**
   * Visual style / MATERIAL — orthogonal to layout (a card design = layout × surface):
   *  - "flat"  borderless, a top-rule only (editorial; Twingate)
   *  - "glass" the frosted glass-surface panel (the AI-lab material)
   *  - "lit"   a blue-tinted glass with a soft blue glow (live / accent)
   *  - "solid" a contained opaque neutral-fill card
   */
  surface?: "flat" | "glass" | "lit" | "solid";
}

/** Radial progress dial with the value centred (the `ring` layout). */
function StatRing({
  value,
  suffix,
  progress,
}: {
  value: ReactNode;
  suffix?: ReactNode;
  progress: number;
}) {
  const r = 15.5;
  const circumference = 2 * Math.PI * r;
  const dash = Math.max(0, Math.min(1, progress)) * circumference;
  return (
    <div className="relative size-[88px] shrink-0">
      <svg viewBox="0 0 36 36" className="size-full -rotate-90">
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          stroke="hsl(var(--foreground) / 0.1)"
          strokeWidth="2.5"
        />
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          stroke="hsl(var(--success))"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference}`}
        />
      </svg>
      <div className="absolute inset-0 flex items-baseline justify-center gap-0.5">
        <span className="text-[26px] font-semibold tabular-nums leading-none text-foreground">
          {value}
        </span>
        {suffix && (
          <span className="text-xs text-muted-foreground">{suffix}</span>
        )}
      </div>
    </div>
  );
}

export function StatCard({
  label,
  value,
  suffix,
  delta,
  deltaTone = "muted",
  progress = 0,
  action,
  // Chosen design (founder, 2026-06-26): "glass panel" = split × glass.
  layout = "split",
  surface = "glass",
  className,
  ...props
}: StatCardProps) {
  const number = (
    <div className="flex items-baseline gap-1.5">
      <span className="text-4xl font-semibold tabular-nums leading-none text-foreground sm:text-5xl">
        {value}
      </span>
      {suffix && (
        <span className="text-base text-muted-foreground">{suffix}</span>
      )}
    </div>
  );
  const deltaLine = delta ? (
    <p
      className={cn(
        "text-xs",
        deltaTone === "up" ? "text-success" : "text-muted-foreground",
      )}
    >
      {delta}
    </p>
  ) : null;

  const meta = <CardMeta>{label}</CardMeta>;

  // ── the ARRANGEMENT (layout) — content only, no outer chrome ──
  let inner: ReactNode;
  if (layout === "split") {
    inner = (
      <>
        <div className="min-w-0">
          {meta}
          {deltaLine && <div className="mt-1.5">{deltaLine}</div>}
        </div>
        {number}
      </>
    );
  } else if (layout === "meter") {
    inner = (
      <div className="w-full">
        <div className="flex items-baseline justify-between gap-2">
          {meta}
          {deltaLine}
        </div>
        <div className="mt-3">{number}</div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-foreground/[0.08]">
          <div
            className="h-full rounded-full bg-[hsl(var(--success))]"
            style={{ width: `${Math.max(0, Math.min(1, progress)) * 100}%` }}
          />
        </div>
      </div>
    );
  } else if (layout === "ring") {
    inner = (
      <>
        <StatRing value={value} suffix={suffix} progress={progress} />
        <div className="min-w-0">
          {meta}
          {deltaLine && <div className="mt-1.5">{deltaLine}</div>}
        </div>
      </>
    );
  } else {
    // stacked
    inner = (
      <div className="w-full">
        <div className="flex items-start justify-between gap-2">
          {meta}
          {action}
        </div>
        <div className="mt-3">{number}</div>
        {deltaLine && <div className="mt-2">{deltaLine}</div>}
      </div>
    );
  }

  // ── the MATERIAL (surface) — the outer chrome, orthogonal to layout ──
  const surfaceClass = {
    flat: "border-t border-[hsl(var(--glass-border))] pt-5",
    glass: "glass-surface rounded-2xl p-5",
    lit: "rounded-2xl border border-[hsl(var(--success)/0.3)] bg-[hsl(var(--success)/0.06)] p-5 shadow-[0_0_50px_-16px_hsl(var(--success)/0.5)] backdrop-blur-xl",
    solid:
      "rounded-2xl border border-[hsl(var(--glass-border))] bg-foreground/[0.05] p-5",
  }[surface];
  // split / ring lay their parts out in a row
  const rowClass =
    layout === "split"
      ? "flex items-center justify-between gap-4"
      : layout === "ring"
        ? "flex items-center gap-4"
        : "";

  return (
    <div className={cn(surfaceClass, rowClass, className)} {...props}>
      {inner}
    </div>
  );
}

/**
 * ProofLedgerCard — sectioned list of proof rows with leading glyph +
 * verified-state label. The vouch/evidence ledger: grouped, hairline-divided,
 * glyph-led rows that read as authoritative without any fill. Verified state
 * is a tiny check glyph + a muted state word — NOT a colored status dot.
 */
export interface ProofLedgerRow {
  key: string;
  /** Leading glyph — an avatar (voucher) or source icon (milestone). */
  glyph: ReactNode;
  /** Foreground primary line: the proof claim or voucher name. */
  primary: ReactNode;
  /** Muted secondary state line, e.g. "Vouched by — Title" / "Awaiting confirmation". */
  secondary?: ReactNode;
  /** Whether the verified check glyph shows on the row glyph. */
  verified?: boolean;
  /** Right-pinned chevron or soft-glass state chip. */
  trailing?: ReactNode;
}

export interface ProofLedgerGroup {
  key: string;
  label: ReactNode;
  rows: ProofLedgerRow[];
}

export interface ProofLedgerCardProps extends Omit<CardProps, "children"> {
  groups: ProofLedgerGroup[];
}

export function ProofLedgerCard({
  groups,
  variant = "proof",
  radius = "lg",
  className,
  ...props
}: ProofLedgerCardProps) {
  return (
    <Card
      variant={variant}
      padding="none"
      radius={radius}
      className={className}
      {...props}
    >
      {groups.map((group, gi) => (
        <div
          key={group.key}
          className={cn(gi > 0 && "border-t border-[hsl(var(--glass-border))]")}
        >
          <CardMeta className="px-5 pb-1 pt-4">{group.label}</CardMeta>
          <div>
            {group.rows.map((row) => (
              <div
                key={row.key}
                data-slot="ledger-row"
                className="flex items-center gap-3 px-5 py-3.5"
              >
                <span className="relative shrink-0">
                  <span className="glass-surface flex size-9 items-center justify-center overflow-hidden rounded-full backdrop-blur-none">
                    {row.glyph}
                  </span>
                  {row.verified && (
                    <span className="absolute -bottom-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-background text-success">
                      <CheckGlyph className="size-3" />
                    </span>
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {row.primary}
                  </p>
                  {row.secondary && (
                    <p className="truncate text-xs text-muted-foreground">
                      {row.secondary}
                    </p>
                  )}
                </div>
                {row.trailing && <div className="shrink-0">{row.trailing}</div>}
              </div>
            ))}
          </div>
        </div>
      ))}
    </Card>
  );
}

/** Hairline check glyph — verified state, never a colored status dot. */
function CheckGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden
      className={cn("size-3", className)}
    >
      <path
        d="M2.5 6.2 4.8 8.5 9.5 3.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export { cardVariants };

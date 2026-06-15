"use client";

/**
 * /design — the Feedback & utility batch, rendered live with every state.
 *
 * Toaster · Skeleton · EmptyState · Section · Filter/FilterGroup ·
 * Rail/RailItem/RailSection · AnchoredPopover · Drawer. Each renders its
 * variants and states so the showcase IS the spec (PRIMITIVES §"Feedback &
 * utility" + the §1 rubric). Motion is calm and settles; nothing loops.
 */

import {
  CircleCheck,
  GitBranch,
  Inbox,
  Plug,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";

import {
  AnchoredPopover,
  Badge,
  Button,
  Chip,
  Drawer,
  EmptyState,
  Filter,
  FilterGroup,
  Rail,
  RailItem,
  RailSection,
  Section,
  SkillChip,
  Skeleton,
  StatusTag,
  Surface,
  TagChip,
} from "@/components/ui-next";

function DemoLabel({ children }: { children: ReactNode }) {
  return <p className="eyebrow-strong">{children}</p>;
}

function Caption({ children }: { children: ReactNode }) {
  return (
    <p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">
      {children}
    </p>
  );
}

const CHIP_FILTERS = ["Code", "Hardware", "Civic", "Docs"] as const;

export function UtilityDemos() {
  const [filter, setFilter] = useState("all");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>(["Code"]);

  const toggle = (tag: string) =>
    setPicked((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );

  return (
    <div className="space-y-10">
      {/* ── Toaster ─────────────────────────────────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>Toaster · success / error / info</DemoLabel>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              toast.success("Record published", {
                description: "Your public page is live.",
              })
            }
          >
            Success toast
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              toast.error("Source fetch failed", {
                description: "Re-authorize GitHub to keep it fresh.",
              })
            }
          >
            Error toast
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              toast.info("Draft saved", {
                description: "Pick up where you left off anytime.",
              })
            }
          >
            Info toast
          </Button>
        </div>
        <Caption>
          Bottom-right, hairline card, auto-dismiss (~4s). The surface stays
          neutral; only the leading icon tints — blue for done, red for error,
          neutral for info. No pulse, no loop: it marks one event, then leaves.
        </Caption>
      </div>

      {/* ── Skeleton ────────────────────────────────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>
          Skeleton · single sweep, static under reduced motion
        </DemoLabel>
        <Surface variant="solid" radius="xl" padding="md" className="max-w-md">
          <div className="flex items-center gap-4">
            <Skeleton variant="avatar" />
            <div className="flex-1 space-y-2">
              <Skeleton variant="title" />
              <Skeleton variant="text" />
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <Skeleton variant="chip" />
            <Skeleton variant="chip" />
            <Skeleton variant="button" />
          </div>
        </Surface>
        <Caption>
          One sheen sweep that runs once and rests — not an ambient loop. Under
          `prefers-reduced-motion` the sweep is omitted entirely and the
          placeholder is a flat, tinted block. Tints come from `--skeleton-base`
          / `--skeleton-sheen`.
        </Caption>
      </div>

      {/* ── EmptyState ──────────────────────────────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>EmptyState · one honest next step / error</DemoLabel>
        <div className="grid gap-4 md:grid-cols-2">
          <EmptyState
            icon={<Inbox aria-hidden />}
            title="No projects yet"
            description="Paste a repo, a live URL, or a description — your record starts with one."
            action={{ label: "Start a project", href: "/join" }}
          />
          <EmptyState
            variant="error"
            icon={<TriangleAlert aria-hidden />}
            title="Couldn't load opportunities"
            description="The matcher hit an error. Retry in a moment."
            action={
              <Button size="sm" variant="outline">
                Retry
              </Button>
            }
          />
        </div>
        <Caption>
          Owner surfaces get exactly one honest next step (a link or an action),
          never filler prose. Public surfaces render nothing instead — the
          no-filler rule lives at the call site. `error` re-tints the frame to
          the destructive channel without changing the layout.
        </Caption>
      </div>

      {/* ── Section ─────────────────────────────────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>Section · page band (distinct from RowGroup)</DemoLabel>
        <div className="overflow-hidden rounded-card border border-dashed border-border">
          <Section maxWidth="md" padding="sm" className="px-0">
            <div className="rounded-control bg-muted/40 p-4 text-center text-sm text-foreground-secondary">
              A Section centers content in a reading column and owns vertical
              band rhythm. The dashed frame shows its bounds — it has no surface
              of its own.
            </div>
          </Section>
        </div>
        <Caption>
          A layout band: reading-width wrapper + page rhythm, separated by
          whitespace, no border or fill. Intentionally not a `RowGroup` (which
          groups list rows) and not a `Card` (a single inspectable object).
        </Caption>
      </div>

      {/* ── Filter / FilterGroup ────────────────────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>Filter · selection chips (calm, no scale)</DemoLabel>
        <div className="space-y-4">
          <FilterGroup
            value={filter}
            onValueChange={setFilter}
            options={[
              { value: "all", label: "All work" },
              { value: "code", label: "Code" },
              { value: "civic", label: "Civic" },
              { value: "hardware", label: "Hardware" },
            ]}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Filter active>Active</Filter>
            <Filter>Inactive</Filter>
            <Filter tone="quiet" active>
              Active · quiet
            </Filter>
            <Filter size="sm">Small</Filter>
            <Filter disabled>Disabled</Filter>
          </div>
        </div>
        <Caption>
          Selection routes through an interactive chip: a real button with
          `aria-pressed`, color-only motion (no hover/press scale — §1).
          Selected = neutral-ink fill; the quiet tone keeps a hairline instead.
        </Caption>
      </div>

      {/* ── Rail ────────────────────────────────────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>Rail · persistent side context</DemoLabel>
        <Rail
          variant="solid"
          title="Record readiness"
          description="What a reader sees first."
          className="max-w-xs"
        >
          <RailSection title="Sources">
            <RailItem
              icon={<GitBranch aria-hidden />}
              label="GitHub"
              value="3 projects"
              status="success"
              statusLabel="Contributing"
            />
            <RailItem
              icon={<Plug aria-hidden />}
              label="Live URL"
              description="Last fetch failed — repair to keep it fresh."
              status="warning"
              statusLabel="Needs attention"
            />
          </RailSection>
          <RailSection title="Trust">
            <RailItem
              icon={<ShieldCheck aria-hidden />}
              label="Mentor vouch"
              active
              description="Alan Soto attested to the pantry redesign."
            />
          </RailSection>
        </Rail>
        <Caption>
          A flat hairline aside that stacks `RailSection` groups of `RailItem`
          rows. The active item carries a single blue (success-channel) border —
          blue means selected/active, rationed. Calm color transitions only.
        </Caption>
      </div>

      {/* ── AnchoredPopover ─────────────────────────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>AnchoredPopover · inspect on demand</DemoLabel>
        <AnchoredPopover
          id="utility-popover-demo"
          triggerAriaLabel="Show all tags"
          panelAriaLabel="Full tag list"
          trigger={
            <Badge variant="secondary" appearance="ghost" size="lg">
              +3 more
            </Badge>
          }
        >
          <div className="flex max-w-[260px] flex-wrap gap-2">
            <Badge variant="secondary" appearance="light" size="lg">
              typescript
            </Badge>
            <Badge variant="secondary" appearance="light" size="lg">
              firebase
            </Badge>
            <Badge variant="secondary" appearance="light" size="lg">
              hardware
            </Badge>
          </div>
        </AnchoredPopover>
        <Caption>
          A top-layer panel the browser positions and dismisses — native popover
          semantics (light dismiss + Esc) plus CSS anchor positioning, zero JS
          measurement. For overflow counts and field details; menus with
          selection state stay on DropdownMenu.
        </Caption>
      </div>

      {/* ── Drawer ──────────────────────────────────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>Drawer · mobile sheet</DemoLabel>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setDrawerOpen(true)}
        >
          Open drawer
        </Button>
        <Drawer
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
          title="Send your record"
          description="Pick where this goes — a mentor, a recruiter, or a public link."
        >
          <div className="space-y-3">
            <EmptyState
              size="sm"
              icon={<CircleCheck aria-hidden />}
              title="Ready to send"
              description="Your record renders the same for every reader."
            />
            <Button block onClick={() => setDrawerOpen(false)}>
              Copy link
            </Button>
          </div>
        </Drawer>
        <Caption>
          The mobile sheet: hairline top edge, named `rounded-shell` corner,
          safe-area padding, swipe-to-dismiss. vaul owns the focus trap and
          scroll lock; the global reduced-motion rule clamps the slide to
          instant.
        </Caption>
      </div>

      {/* ── Chip ────────────────────────────────────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>Chip · interactive token (selectable / removable)</DemoLabel>
        <div className="flex flex-wrap items-center gap-2">
          {CHIP_FILTERS.map((tag) => (
            <Chip
              key={tag}
              size="sm"
              selected={picked.includes(tag)}
              onClick={() => toggle(tag)}
            >
              {tag}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SkillChip skill="TypeScript" size="sm" />
          <SkillChip skill="Firebase" size="sm" />
          <TagChip
            tag="hardware"
            size="sm"
            onRemove={() => {
              /* demo only */
            }}
          />
          <TagChip
            tag="civic"
            size="sm"
            onRemove={() => {
              /* demo only */
            }}
          />
        </div>
        <Caption>
          The interactive half of the Badge/Chip boundary. Selection is the
          primary state — a single rationed blue fill (`selected`), rendered as
          a real button with `aria-pressed`. Removable tags keep a nested
          dismiss target. Motion is color-only; the old scale entrance is gone.
        </Caption>
      </div>

      {/* ── StatusTag ───────────────────────────────────────────────────── */}
      <div className="space-y-3">
        <DemoLabel>StatusTag · calm (default) vs pill emphasis</DemoLabel>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <StatusTag tone="live">Live</StatusTag>
          <StatusTag tone="building">Building</StatusTag>
          <StatusTag tone="failed">Failed</StatusTag>
          <StatusTag tone="queued">Queued</StatusTag>
          <StatusTag tone="done" mono>
            200 · 1.2s
          </StatusTag>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusTag tone="live" emphasis="pill">
            Live
          </StatusTag>
          <StatusTag tone="building" emphasis="pill">
            Building
          </StatusTag>
          <StatusTag tone="failed" emphasis="pill">
            Failed
          </StatusTag>
          <StatusTag tone="idle" emphasis="pill">
            Idle
          </StatusTag>
        </div>
        <Caption>
          Default is `calm` — the dot carries the tone color, the label stays
          neutral (the Vercel/Linear deploy-list idiom). {'`emphasis="pill"`'}{" "}
          is the louder bordered/tinted form, reserved for places status must
          shout. Static dot only; no pulse.
        </Caption>
      </div>
    </div>
  );
}

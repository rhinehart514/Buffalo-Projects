/**
 * /design — server-rendered sections.
 *
 * Every color, scale, and theme value on this page is imported from the
 * token source files that ship the product. Nothing here copies a hex
 * string by hand, so the page cannot drift from the system it documents.
 *
 * The one transcribed block is the anti-generic blocklist, which is prose
 * doctrine from the repo-root DESIGN.md (kept in sync by hand — it is a
 * rule list, not a token).
 */

import type { ReactNode } from "react";

import type * as Ui from "@/components/ui";
import { Display } from "@/components/ui";
import {
  PROFILE_THEMES,
  PROFILE_THEME_LABELS,
  PROFILE_THEME_SWATCH,
  DEFAULT_PROFILE_THEME,
} from "@/constants/profileThemes";
import { COLOR_PRIMITIVES } from "@/tokens/primitives/colors";
import { SPACING_PRIMITIVES } from "@/tokens/primitives/spacing";
import { FONT_SIZES, LETTER_SPACING } from "@/tokens/primitives/typography";
import { BACKGROUND, TEXT } from "@/tokens/semantic/colors";

// ─────────────────────────────────────────────────────────────────────
// Shared shells
// ─────────────────────────────────────────────────────────────────────

export function DocSection({
  id,
  eyebrow,
  title,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="grid gap-6 border-t border-border py-12 md:grid-cols-[220px_minmax(0,1fr)] md:gap-12"
    >
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-2 text-lg font-semibold leading-snug text-foreground">
          {title}
        </h2>
      </div>
      <div className="min-w-0 space-y-8">{children}</div>
    </section>
  );
}

function SubLabel({ children }: { children: ReactNode }) {
  return <p className="eyebrow-strong">{children}</p>;
}

function MonoValue({ children }: { children: ReactNode }) {
  return (
    <code className="font-mono text-[11px] leading-4 text-foreground-secondary">
      {children}
    </code>
  );
}

function RuleList({ items }: { items: readonly string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li
          key={item}
          className="flex gap-3 text-sm leading-relaxed text-foreground-secondary"
        >
          <span
            aria-hidden
            className="mt-[0.62em] h-px w-3 shrink-0 bg-border"
          />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Point of view
// ─────────────────────────────────────────────────────────────────────

export function PovSection() {
  return (
    <DocSection
      id="pov"
      eyebrow="Point of view"
      title="Flat OSS-ecosystem telemetry"
    >
      <p className="max-w-[65ch] text-sm leading-relaxed text-foreground-secondary">
        Buffalo Projects is an inspectable work record, so the interface reads
        like telemetry from a healthy open-source ecosystem: true black,
        editorial, and dense, with the builder&apos;s work carrying the energy.
        Brand blue <MonoValue>{COLOR_PRIMITIVES.blue[500]}</MonoValue> is the
        single chromatic accent and it is reserved: live, connected, active,
        selected, and done. Floating chrome uses opaque neutral surfaces and
        borders, never translucent material. Motion communicates state change;
        it never implies background intelligence that is not happening. And
        missing builder content renders as nothing — never as system filler
        copy.
      </p>
      <RuleList
        items={[
          "True-black canvas. Surfaces step up through cool neutrals and hairline borders, not decorative shadows.",
          `Brand blue ${COLOR_PRIMITIVES.blue[500]} carries live / active / done. It is information, not decoration.`,
          "Opaque surfaces throughout. Floating chrome steps up by neutral fill and border, never blur or glow.",
          "Motion = state change. Ease-out entrances, no bounce by default, no looping affordances.",
          "Type, spacing, and hierarchy do the work before color is allowed to.",
          "No filler: when a builder has not shipped something, the page shows nothing in that spot.",
        ]}
      />
    </DocSection>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Color
// ─────────────────────────────────────────────────────────────────────

function Swatch({
  value,
  name,
  role,
  border = false,
}: {
  value: string;
  name: string;
  role: string;
  border?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 py-2">
      <span
        aria-hidden
        className={`h-9 w-9 shrink-0 rounded-md ${border ? "border border-border" : ""}`}
        style={{ backgroundColor: value }}
      />
      <div className="min-w-0">
        <p className="truncate text-sm text-foreground">{name}</p>
        <p className="truncate text-xs text-foreground-secondary">{role}</p>
      </div>
      <span className="ml-auto">
        <MonoValue>{value}</MonoValue>
      </span>
    </div>
  );
}

const NEUTRAL_ROLES = [
  {
    name: "Canvas",
    role: "App background — true black",
    value: BACKGROUND.canvas,
  },
  {
    name: "Surface",
    role: "Workspace surface, one step above canvas",
    value: BACKGROUND.surface.base,
  },
  {
    name: "Surface / secondary",
    role: "Elevated surface for inspectable objects",
    value: BACKGROUND.surface.secondary,
  },
  {
    name: "Text / primary",
    role: "Near-white ink, never pure white",
    value: TEXT.primary,
  },
  {
    name: "Text / secondary",
    role: "Metadata and supporting copy",
    value: TEXT.secondary,
  },
  {
    name: "Text / tertiary",
    role: "Labels and de-emphasized detail",
    value: TEXT.tertiary,
  },
] as const;

const STATUS_ROLES = [
  {
    name: "Success / live",
    role: "Brand blue — live, connected, active, done",
    value: COLOR_PRIMITIVES.blue[500],
  },
  {
    name: "Warning",
    role: "Muted repair amber, real status only",
    value: COLOR_PRIMITIVES.amber[500],
  },
  {
    name: "Error",
    role: "Desaturated brick red, real status only",
    value: COLOR_PRIMITIVES.red[500],
  },
] as const;

const BLUE_SCALE_STEPS = [
  50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950,
] as const;

export function ColorSection() {
  return (
    <DocSection
      id="color"
      eyebrow="Color"
      title="Eggshell field, ink structure, one cobalt signal"
    >
      <p className="max-w-[65ch] text-sm leading-relaxed text-foreground-secondary">
        The library is intentionally staged on a warm eggshell field so the same
        real components can be judged outside the dark workspace. Ink carries
        hierarchy and rules; the existing Buffalo cobalt remains the only active
        signal. This scope does not recolor the product workspace.
      </p>
      <div>
        <SubLabel>Underlying workspace tokens</SubLabel>
        <div className="mt-3 divide-y divide-border/60">
          {NEUTRAL_ROLES.map((token) => (
            <Swatch key={token.name} {...token} border />
          ))}
        </div>
      </div>

      <div>
        <SubLabel>Hairline borders</SubLabel>
        <div className="mt-3 divide-y divide-border/60">
          <Swatch
            name="Border / default"
            role="Default hairline on surfaces and cards"
            value={COLOR_PRIMITIVES.neutral[200]}
            border
          />
          <Swatch
            name="Border / hover"
            role="Interactive hover state"
            value={COLOR_PRIMITIVES.neutral[300]}
            border
          />
          <Swatch
            name="Border / strong"
            role="Emphasized edges"
            value={COLOR_PRIMITIVES.neutral[400]}
            border
          />
        </div>
      </div>

      <div>
        <SubLabel>Status — color is information</SubLabel>
        <div className="mt-3 divide-y divide-border/60">
          {STATUS_ROLES.map((token) => (
            <Swatch key={token.name} {...token} />
          ))}
        </div>
        <p className="mt-3 max-w-[65ch] text-xs leading-relaxed text-foreground-secondary">
          The semantic success channel is brand blue, not green. The retired
          green scale still exists in the primitives for compatibility; it is
          never chosen for new work.
        </p>
      </div>

      <div>
        <SubLabel>Brand blue scale</SubLabel>
        <div className="mt-3 flex overflow-hidden rounded-md border border-border">
          {BLUE_SCALE_STEPS.map((step) => (
            <div key={step} className="min-w-0 flex-1">
              <div
                aria-hidden
                className="h-12"
                style={{ backgroundColor: COLOR_PRIMITIVES.blue[step] }}
              />
              <p className="border-t border-border py-1.5 text-center font-mono text-[10px] leading-none text-foreground-secondary">
                {step}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-foreground-secondary">
          <MonoValue>blue.500 = {COLOR_PRIMITIVES.blue[500]}</MonoValue> is the
          brand mark.{" "}
          <MonoValue>blue.400 = {COLOR_PRIMITIVES.blue[400]}</MonoValue> is
          lifted for legibility on near-black surfaces.
        </p>
      </div>

      <RuleList
        items={[
          "Use semantic tokens; never hardcode color in route files.",
          "Primary buttons and whole surfaces are never blue by default.",
          "Brand blue may appear as quiet system affordance: focus rings, text selection, auth links, subtle accent borders.",
        ]}
      />
    </DocSection>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Typography
// ─────────────────────────────────────────────────────────────────────

const TYPE_SCALE_STEPS = [
  "xs",
  "sm",
  "base",
  "lg",
  "xl",
  "2xl",
  "3xl",
  "4xl",
] as const;

export function TypographySection() {
  return (
    <DocSection
      id="typography"
      eyebrow="Typography"
      title="Geist Sans speaks, Geist Mono seasons"
    >
      <p className="max-w-[65ch] text-sm leading-relaxed text-foreground-secondary">
        Geist Sans carries all interface and content. Geist Mono is seasoning,
        not the product personality — it appears only on code-shaped data:
        command signatures, API paths, file names, and literal machine-readable
        values. Never on headings, eyebrows, badges, or large numerals.
      </p>

      <div>
        <SubLabel>Scale</SubLabel>
        <div className="mt-3 divide-y divide-border/60">
          {TYPE_SCALE_STEPS.map((step) => (
            <div key={step} className="flex items-baseline gap-4 py-2.5">
              <span className="w-20 shrink-0">
                <MonoValue>
                  {step} · {FONT_SIZES[step]}
                </MonoValue>
              </span>
              <span
                className="truncate text-foreground"
                style={{ fontSize: FONT_SIZES[step], lineHeight: 1.2 }}
              >
                Shipped work, inspectable
              </span>
            </div>
          ))}
        </div>
      </div>

      <div>
        <SubLabel>Display scale — the headline voice</SubLabel>
        <p className="mb-4 mt-1 max-w-[65ch] text-xs text-foreground-secondary">
          The <MonoValue>Display</MonoValue> primitive: Geist Sans at true
          hero/section scale, balanced breaks, tight leading, no negative
          tracking. Reserved for hero and band headlines (the join DROP
          question, the BECOME through-line) — never ordinary UI.
        </p>
        <div className="space-y-5">
          {(["xl", "lg", "md"] as const).map((size) => (
            <div key={size} className="flex flex-col gap-1.5">
              <MonoValue>Display size=&quot;{size}&quot;</MonoValue>
              <Display size={size} as="p">
                What have you shipped in Buffalo?
              </Display>
            </div>
          ))}
        </div>
      </div>

      <div>
        <SubLabel>Eyebrow system</SubLabel>
        <div className="mt-3 space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <p className="eyebrow">Work timeline</p>
            <MonoValue>.eyebrow — section label, tertiary ink</MonoValue>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <p className="eyebrow-strong">Connected sources</p>
            <MonoValue>
              .eyebrow-strong — in-card label, secondary ink
            </MonoValue>
          </div>
          <div className="flex items-baseline justify-between gap-4">
            <p className="eyebrow-mono">/b/handle/json</p>
            <MonoValue>.eyebrow-mono — code/path keys only</MonoValue>
          </div>
        </div>
        <p className="mt-3 text-xs text-foreground-secondary">
          Uppercase labels stay small and use the existing global utilities.
          Wide label tracking is tokenized at{" "}
          <MonoValue>letterSpacing.label = {LETTER_SPACING.label}</MonoValue>.
        </p>
      </div>

      <RuleList
        items={[
          "No negative letter spacing in new UI.",
          "No new viewport-scaling font sizes for ordinary interface text.",
          "Hero-scale type is reserved for true hero contexts.",
          "Body line lengths stay readable — usually 65 to 75 characters.",
        ]}
      />
    </DocSection>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Radius
// ─────────────────────────────────────────────────────────────────────

const RADIUS_TOKENS = [
  { variable: "--radius-badge", usage: "Badges and compact chips" },
  { variable: "--radius-button", usage: "Buttons and inline controls" },
  { variable: "--radius-input", usage: "Inputs, selects, text areas" },
  { variable: "--radius-card", usage: "Cards — inspectable objects" },
  { variable: "--radius-overlay", usage: "Menus, popovers, dialogs" },
  { variable: "--radius-shell", usage: "Page-level shells and panels" },
  { variable: "--radius-full", usage: "Pills and circular controls" },
] as const;

export function RadiusSection() {
  return (
    <DocSection
      id="radius"
      eyebrow="Radius"
      title="Corners describe an object boundary"
    >
      <p className="max-w-[65ch] text-sm leading-relaxed text-foreground-secondary">
        Radius is not a layer of polish applied to every region. Controls,
        overlays, and genuinely bounded objects use named corners; rows and
        ordinary page sections remain in the reading flow. The tokens below are
        CSS custom properties defined in{" "}
        <MonoValue>src/styles/globals.css</MonoValue> and consumed through
        Tailwind aliases (<MonoValue>rounded-button</MonoValue>,{" "}
        <MonoValue>rounded-card</MonoValue>, …). The corners rendered here come
        straight from the live variables.
      </p>
      <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 md:grid-cols-4">
        {RADIUS_TOKENS.map((token) => (
          <div key={token.variable}>
            <div
              aria-hidden
              className="h-16 w-full border border-border bg-card"
              style={{ borderRadius: `var(${token.variable})` }}
            />
            <p className="mt-2">
              <MonoValue>{token.variable}</MonoValue>
            </p>
            <p className="mt-0.5 text-xs text-foreground-secondary">
              {token.usage}
            </p>
          </div>
        ))}
      </div>
      <RuleList
        items={[
          "No container without a named boundary, state, or interaction reason.",
          "Pills are reserved for tags, filters, compact status, and circular controls.",
          "Repeated comparable work uses rows and hairlines before cards.",
        ]}
      />
    </DocSection>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Spacing
// ─────────────────────────────────────────────────────────────────────

// The steps that actually shape product surfaces — gaps, paddings, and
// section rhythm. The full rem scale lives in the token file.
const SPACING_STEPS = [1, 2, 3, 4, 6, 8, 10, 12, 16] as const;

export function SpacingSection() {
  return (
    <DocSection
      id="spacing"
      eyebrow="Spacing"
      title="An 8px grid, read as rhythm"
    >
      <p className="max-w-[65ch] text-sm leading-relaxed text-foreground-secondary">
        Spacing runs on a 4px base unit (8px grid) from{" "}
        <MonoValue>src/tokens/primitives/spacing.ts</MonoValue>. Density is the
        default — telemetry breathes through consistent rhythm, not through
        oversized padding. Cards sit at 16–24px internal padding; page sections
        step in 40–48px; hairline borders do the separating that whitespace
        would otherwise have to.
      </p>
      <div className="space-y-2">
        {SPACING_STEPS.map((step) => (
          <div key={step} className="flex items-center gap-4">
            <div className="w-24 shrink-0 text-right">
              <MonoValue>
                {step} · {SPACING_PRIMITIVES.rem[step]}
              </MonoValue>
            </div>
            <div
              aria-hidden
              className="h-3 bg-foreground/20"
              style={{ width: SPACING_PRIMITIVES.rem[step] }}
            />
          </div>
        ))}
      </div>
    </DocSection>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Navigation motion (the view-transition spine)
// ─────────────────────────────────────────────────────────────────────

export function NavigationMotionNotes() {
  return (
    <div className="space-y-4">
      <SubLabel>Navigation is part of the motion language</SubLabel>
      <p className="max-w-[65ch] text-sm leading-relaxed text-foreground-secondary">
        The product navigates as one continuous surface. Page-level crossfades
        and shared elements (a project card grows into its work page hero) run
        on the browser&apos;s view-transition API, tuned to the same curves as
        component motion — and theme switches crossfade the whole record instead
        of hard-repainting. Public record sections settle in as the reader
        reaches them via scroll-driven animation: compositor-thread, zero
        JavaScript, and fully visible where the browser lacks support. All of it
        declared in <MonoValue>src/styles/globals.css</MonoValue> and{" "}
        <MonoValue>src/lib/viewTransitions.ts</MonoValue>.
      </p>
      <RuleList
        items={[
          "Root crossfade 0.3s on the house ease-out; shared elements settle at 0.35s.",
          "Reveal travel stays small (12px) — it is settling, not parallax.",
          "prefers-reduced-motion disables all of it; unsupporting browsers simply snap.",
          "Optical text trimming (text-trim-cap) is opt-in per component for labels and numerals that must center true.",
        ]}
      />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Curated profile themes
// ─────────────────────────────────────────────────────────────────────

export function ThemesSection() {
  return (
    <DocSection
      id="themes"
      eyebrow="Profile themes"
      title="Curated tone, never a color picker"
    >
      <p className="max-w-[65ch] text-sm leading-relaxed text-foreground-secondary">
        Builders pick the tone of their public record from a fixed set of
        pre-designed themes. Every option stays inside the system: dark family
        only, brand blue identical across all of them, no gradients. Themes
        apply as scoped CSS-variable overrides on the profile wrapper, so a
        theme never leaks into the rest of the app — and the page cannot be made
        ugly.
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        {PROFILE_THEMES.map((theme) => (
          <div
            key={theme}
            className="overflow-hidden rounded-card border border-border"
          >
            <div
              aria-hidden
              className="h-20 border-b border-border"
              style={{ backgroundColor: PROFILE_THEME_SWATCH[theme] }}
            />
            <div className="bg-card p-3">
              <p className="text-sm text-foreground">
                {PROFILE_THEME_LABELS[theme]}
                {theme === DEFAULT_PROFILE_THEME ? (
                  <span className="ml-2 text-xs text-foreground-secondary">
                    default
                  </span>
                ) : null}
              </p>
              <p className="mt-1">
                <MonoValue>{PROFILE_THEME_SWATCH[theme]}</MonoValue>
              </p>
            </div>
          </div>
        ))}
      </div>
    </DocSection>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Component inventory
// ─────────────────────────────────────────────────────────────────────

// Typed against the real barrel: if an export listed here is removed or
// renamed in ui/index.ts, `pnpm typecheck` fails and this page must
// be updated before it ships stale.
type UiExport = keyof typeof Ui;

const COMPONENT_INVENTORY: ReadonlyArray<{
  group: string;
  exports: ReadonlyArray<UiExport>;
}> = [
  {
    group: "Buttons + inputs",
    exports: [
      "Alert",
      "Button",
      "Checkbox",
      "DropField",
      "Input",
      "Select",
      "Textarea",
      "Switch",
      "Field",
      "FieldLabel",
      "FieldDescription",
      "FieldError",
      "FieldGroup",
      "InputGroup",
      "InputGroupAddon",
      "InputGroupInput",
      "ButtonGroup",
    ],
  },
  {
    group: "Selection + disclosure",
    exports: [
      "Tabs",
      "TabsList",
      "TabsTrigger",
      "TabsIndicator",
      "TabsContent",
      "SegmentedControl",
      "Combobox",
      "Disclosure",
      "Tooltip",
    ],
  },
  {
    group: "Surfaces + layout",
    exports: [
      "Surface",
      "PageShell",
      "PageHeader",
      "MetricTile",
      "Section",
      "Display",
      "Bento",
      "BentoTile",
      "Card",
      "CardButton",
      "CardLink",
      "CardHeader",
      "CardTitle",
      "CardDescription",
      "CardContent",
      "CardFooter",
      "CardMeta",
      "CardChip",
      "ProofCard",
      "StatCard",
      "ProofLedgerCard",
      "ChoiceCard",
      "MaterialLayer",
      "MobileActionDock",
      "SourceStatusDock",
      "Rail",
      "RailItem",
      "RailSection",
      "Item",
      "ItemContent",
      "ItemTitle",
      "ItemDescription",
      "ItemActions",
    ],
  },
  {
    group: "The record object",
    exports: ["RecordCard", "RecordHero", "AddNextSlot"],
  },
  {
    group: "Status + chips + rows",
    exports: [
      "Badge",
      "Chip",
      "SkillChip",
      "TagChip",
      "AvatarChip",
      "Filter",
      "FilterGroup",
      "StatusDot",
      "StatusGlyph",
      "StatBadge",
      "StatusTag",
      "Row",
      "RowGroup",
      "OpportunityRow",
      "ActivityRow",
      "ActionItemRow",
      "MilestoneRow",
      "ProjectRow",
      "EvidenceRow",
      "SourceHealthRow",
      "SignalNextAction",
      "VelocityGraph",
      "Icon",
    ],
  },
  {
    group: "Overlays + menus",
    exports: [
      "AnchoredPopover",
      "Drawer",
      "ConfirmDialog",
      "DropdownMenu",
      "DropdownMenuTrigger",
      "DropdownMenuContent",
      "DropdownMenuItem",
      "DropdownMenuSeparator",
    ],
  },
  {
    group: "Command",
    exports: ["CommandMenu", "CommandRoot"],
  },
  {
    group: "Trust + public record",
    exports: [
      "ReadinessGate",
      "SendKit",
      "DefaultSendKitActions",
      "TrustGapCard",
      "MatchCard",
      "ProvenanceSummary",
      "OwnerVouchPanel",
      "FeaturedProjectProof",
      "PublicProjectHero",
      "PublicProofTimeline",
      "VouchBlock",
    ],
  },
  {
    group: "Loading + system",
    exports: ["EmptyState", "Skeleton", "Toaster"],
  },
];

// Source: DESIGN.md "Retired patterns" — keep in sync with the doctrine file.
//
// `Composer` / `ProjectComposer` stay retired (2026-06-16): the monolithic
// composer was split, not resurrected. `DropField` composes the ordinary
// Button instead of maintaining a second send-control language.
const RETIRED_PATTERNS = [
  "GlassCard",
  "Composer",
  "ProjectComposer",
  "Gravity",
  "IconGrid",
  "SpotlightCard",
  "HexagonPattern",
  "OperatorSurfaces",
  "WorkspaceShell",
] as const;

export function ComponentInventorySection() {
  return (
    <DocSection
      id="components"
      eyebrow="Components"
      title="ui is the only component system"
    >
      <p className="max-w-[65ch] text-sm leading-relaxed text-foreground-secondary">
        Interface work composes the primitives exported from{" "}
        <MonoValue>src/components/ui/index.ts</MonoValue>. New primitives are
        exported from the same barrel. The names below are type-checked against
        the real exports, so the inventory cannot list a component that no
        longer exists.
      </p>
      <div className="space-y-6">
        {COMPONENT_INVENTORY.map(({ group, exports: names }) => (
          <div key={group}>
            <SubLabel>{group}</SubLabel>
            <p className="mt-2 font-mono text-xs leading-6 text-foreground-secondary">
              {names.join(" · ")}
            </p>
          </div>
        ))}
        <div>
          <SubLabel>Retired — do not resurrect</SubLabel>
          <p className="mt-2 font-mono text-xs leading-6 text-foreground-secondary line-through decoration-foreground-secondary/30">
            {RETIRED_PATTERNS.join(" · ")}
          </p>
        </div>
      </div>
    </DocSection>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Anti-generic blocklist
// ─────────────────────────────────────────────────────────────────────

// Source: DESIGN.md (repo root) — Color rules, Icons And Motion, Layout,
// and Do Not. Transcribed doctrine; update here when DESIGN.md changes.
const BLOCKLIST = [
  "No purple or blue-purple gradient theme.",
  "No neon accents.",
  "No gradient text.",
  "No decorative gradient blobs, bokeh, or orbs.",
  "No side-stripe colored borders as decoration.",
  "No pulsing status dots or pulsing source icons — no animate-ping or animate-pulse affordances.",
  "No fake generation activity; loading states are deterministic and tied to real blocking work.",
  "No mono typography as the visual personality of a page — no mono headings, eyebrows, badges, or large numerals.",
  "No cards inside cards; full page sections are layouts or bands, not cards.",
  "No icons as empty decoration, background texture, or filler.",
  "No oversized card grids or abstract feature blocks.",
  "No system filler copy where builder content is missing — empty renders as nothing.",
  "No generic dark portfolio aesthetics that could belong to any student-building tool.",
] as const;

export function BlocklistSection() {
  return (
    <DocSection
      id="blocklist"
      eyebrow="Blocklist"
      title="What this system refuses"
    >
      <p className="max-w-[65ch] text-sm leading-relaxed text-foreground-secondary">
        The fastest way to look like every AI-generated dark dashboard is to
        accept the defaults. These are standing vetoes, from the doctrine in{" "}
        <MonoValue>DESIGN.md</MonoValue>.
      </p>
      <RuleList items={BLOCKLIST} />
    </DocSection>
  );
}

// ─────────────────────────────────────────────────────────────────────
// Source footnote
// ─────────────────────────────────────────────────────────────────────

const SOURCES = [
  { path: "DESIGN.md", role: "Doctrine — judgment, rules, and vetoes" },
  {
    path: "apps/web/src/tokens/primitives + semantic",
    role: "Color, typography, spacing, and effect tokens",
  },
  {
    path: "apps/web/src/lib/animations.ts",
    role: "Easing curves, springs, durations, variants",
  },
  {
    path: "apps/web/src/constants/profileThemes.ts",
    role: "Curated public-record themes",
  },
  {
    path: "apps/web/src/components/ui/index.ts",
    role: "Component inventory",
  },
  {
    path: "apps/web/src/styles/globals.css",
    role: "CSS variables, radii, eyebrow utilities",
  },
] as const;

export function SourceFootnote() {
  return (
    <DocSection id="source" eyebrow="Source" title="Where the system lives">
      <div className="divide-y divide-border/60">
        {SOURCES.map((source) => (
          <div
            key={source.path}
            className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
          >
            <MonoValue>{source.path}</MonoValue>
            <span className="text-xs text-foreground-secondary">
              {source.role}
            </span>
          </div>
        ))}
      </div>
    </DocSection>
  );
}

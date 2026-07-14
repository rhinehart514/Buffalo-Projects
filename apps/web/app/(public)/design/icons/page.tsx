import type { Metadata } from "next";
import type { ReactNode } from "react";

import { DarkFilmBackdrop } from "../../_components/DarkFilmBackdrop";

import {
  Badge,
  Icon,
  Row,
  type IconName,
  type IconWeight,
} from "@/components/ui-next";

export const metadata: Metadata = {
  title: "Icon system — Phosphor + custom marks",
  robots: { index: false, follow: false },
};

/**
 * /design/icons — the taste gate for the icon de-slop (Phosphor + custom marks,
 * chosen 2026-07). Renders the real `Icon` primitive over the painterly
 * DarkFilmBackdrop so the glass reads as glass (the glass-law fix), NOT flat
 * black. Judge the glyphs here before the 87-file Lucide migration.
 */

const GLASS =
  "rounded-2xl border border-white/[0.08] bg-white/[0.035] backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07),0_22px_60px_-28px_rgba(0,0,0,0.92)]";

// The real product vocabulary — the icons actually in use, by concept.
const UTILITY: { name: IconName; label: string }[] = [
  { name: "github", label: "github" },
  { name: "terminal", label: "terminal" },
  { name: "webhook", label: "webhook" },
  { name: "git-branch", label: "git-branch" },
  { name: "shield-check", label: "shield-check" },
  { name: "check", label: "check" },
  { name: "arrow-up-right", label: "arrow-up-right" },
  { name: "external-link", label: "external-link" },
  { name: "search", label: "search" },
  { name: "send", label: "send" },
  { name: "sparkles", label: "sparkles" },
  { name: "bot", label: "bot" },
  { name: "users", label: "users" },
  { name: "user-check", label: "user-check" },
  { name: "map-pin", label: "map-pin" },
  { name: "calendar", label: "calendar" },
  { name: "folder-open", label: "folder-open" },
  { name: "eye", label: "eye" },
  { name: "settings", label: "settings" },
  { name: "compass", label: "compass" },
];

const WEIGHTS: IconWeight[] = [
  "thin",
  "light",
  "regular",
  "bold",
  "fill",
  "duotone",
];

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="mb-3 text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-white/45">
      {children}
    </p>
  );
}

function Section({
  n,
  title,
  caption,
  children,
}: {
  n: string;
  title: string;
  caption?: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-8">
      <div className="mb-5 flex items-baseline gap-3">
        <span className="text-[0.8rem] font-bold tabular-nums text-[hsl(var(--blue-400))]">
          {n}
        </span>
        <div>
          <h2 className="text-[1.35rem] font-semibold tracking-[-0.02em]">
            {title}
          </h2>
          {caption ? (
            <p className="mt-1 max-w-[64ch] text-[0.92rem] leading-relaxed text-white/55">
              {caption}
            </p>
          ) : null}
        </div>
      </div>
      {children}
    </section>
  );
}

/* ── custom signature marks — geometric, abstract, authored (NOT illustration) ──
   These are the second tier: a small branded set for the moments that carry the
   product's meaning, where an off-the-shelf glyph would read as generic. Blue is
   used as LIGHT (a lit node / an underline), never as fill. */

function MarkRoom({ className = "" }: { className?: string }) {
  // A matched room of 5 — four neutral seats + one lit "you".
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden>
      <circle
        cx="16"
        cy="7"
        r="3"
        stroke="currentColor"
        strokeWidth="1.6"
        opacity="0.85"
      />
      <circle
        cx="7"
        cy="14"
        r="3"
        stroke="currentColor"
        strokeWidth="1.6"
        opacity="0.85"
      />
      <circle
        cx="25"
        cy="14"
        r="3"
        stroke="currentColor"
        strokeWidth="1.6"
        opacity="0.85"
      />
      <circle
        cx="11"
        cy="24"
        r="3"
        stroke="currentColor"
        strokeWidth="1.6"
        opacity="0.85"
      />
      <circle cx="21" cy="24" r="3" fill="hsl(var(--blue-400))" />
      <circle
        cx="21"
        cy="24"
        r="6"
        stroke="hsl(var(--blue-400))"
        strokeWidth="1.2"
        opacity="0.4"
      />
    </svg>
  );
}

function MarkRecord({ className = "" }: { className?: string }) {
  // Layered work entries over time + a blue through-line (the record's spine).
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden>
      <rect
        x="6"
        y="6"
        width="20"
        height="5"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.6"
        opacity="0.5"
      />
      <rect
        x="6"
        y="13.5"
        width="20"
        height="5"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.6"
        opacity="0.75"
      />
      <rect
        x="6"
        y="21"
        width="20"
        height="5"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M4 28.5h24"
        stroke="hsl(var(--blue-400))"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MarkVouch({ className = "" }: { className?: string }) {
  // A witness ring closing around a lit node — attestation, on the record.
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden>
      <path
        d="M16 4a12 12 0 1 1-8.5 3.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.7"
      />
      <path
        d="M11 16.5l3.5 3.5L22 12"
        stroke="hsl(var(--blue-400))"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MarkSelfFill({ className = "" }: { className?: string }) {
  // Sources converging into one node — the record that fills itself.
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden>
      <path
        d="M5 6h6M5 6v6"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.6"
      />
      <path
        d="M27 6h-6M27 6v6"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.6"
      />
      <path
        d="M9 9l7 7 7-7"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.6"
      />
      <circle cx="16" cy="22" r="4" fill="hsl(var(--blue-400))" />
      <circle
        cx="16"
        cy="22"
        r="7"
        stroke="hsl(var(--blue-400))"
        strokeWidth="1.2"
        opacity="0.4"
      />
    </svg>
  );
}

const MARKS: {
  mark: (p: { className?: string }) => ReactNode;
  label: string;
  use: string;
}[] = [
  { mark: MarkRoom, label: "room", use: "the matched cohort" },
  { mark: MarkRecord, label: "record", use: "the proof you leave with" },
  { mark: MarkVouch, label: "vouch", use: "a witness, on the record" },
  { mark: MarkSelfFill, label: "self-filling", use: "sources → one record" },
];

export default function IconSystemPage() {
  return (
    <div className="dark relative min-h-screen overflow-hidden bg-[#070809] text-white">
      <DarkFilmBackdrop />

      <div className="relative z-10 mx-auto max-w-[1080px] px-6 py-24 md:px-10">
        <header className={`${GLASS} p-8 md:p-10`}>
          <Eyebrow>Design system · icon de-slop</Eyebrow>
          <h1 className="text-balance text-[clamp(2.2rem,5vw,3.4rem)] font-semibold leading-[0.98] tracking-[-0.03em]">
            Phosphor, plus a set of our own.
          </h1>
          <p className="mt-5 max-w-[62ch] text-[16px] leading-relaxed text-white/65">
            Two tiers. A precise utility set (Phosphor) for the ninety percent,
            and a small branded set for the moments that carry the
            product&apos;s meaning. Blue enters as light — a lit node, a duotone
            pass, an underline — never as fill. Rendered over the real painterly
            backdrop, so the glass reads as glass. This is the gate: judge the
            glyphs, then we migrate.
          </p>
        </header>

        {/* 01 — utility set, in glass */}
        <Section
          n="01"
          title="The utility set"
          caption="The real product vocabulary, in Phosphor regular. Calmer and rounder than Lucide's default line — and one family end to end, so nothing reads as borrowed."
        >
          <div className={`${GLASS} p-6`}>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
              {UTILITY.map(({ name, label }) => (
                <div
                  key={name}
                  className="flex flex-col items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] py-4"
                >
                  <Icon name={name} className="size-6 text-white/85" />
                  <span className="text-[0.68rem] text-white/40">{label}</span>
                </div>
              ))}
            </div>
          </div>
        </Section>

        {/* 02 — weight ladder */}
        <Section
          n="02"
          title="The weight ladder"
          caption="Phosphor is weight-based, not stroke-based — so we pick a utility default and reserve the heavier and duotone weights for emphasis. My default: regular. Duotone is the accent weight (far right)."
        >
          <div className={`${GLASS} flex flex-wrap items-end gap-6 p-6`}>
            {WEIGHTS.map((w) => (
              <div key={w} className="flex flex-col items-center gap-2">
                <Icon
                  name="shield-check"
                  weight={w}
                  className={
                    w === "duotone"
                      ? "size-9 text-[hsl(var(--blue-400))]"
                      : "size-9 text-white/85"
                  }
                />
                <span className="text-[0.68rem] uppercase tracking-wide text-white/40">
                  {w}
                </span>
              </div>
            ))}
          </div>
        </Section>

        {/* 03 — blue-as-light, inside the glyph */}
        <Section
          n="03"
          title="Blue-as-light, inside the glyph"
          caption="The distinctive move: the duotone weight renders a faded second pass in the same color, so a live/seen state can glow from within the icon itself. Regular (neutral) on the left, duotone-blue (lit) on the right — same glyphs."
        >
          <div className="grid gap-4 md:grid-cols-2">
            <div className={`${GLASS} p-6`}>
              <p className="mb-4 text-[0.72rem] uppercase tracking-[0.14em] text-white/40">
                Neutral · regular
              </p>
              <div className="flex gap-6">
                {(
                  [
                    "github",
                    "terminal",
                    "shield-check",
                    "sparkles",
                  ] as IconName[]
                ).map((n) => (
                  <Icon key={n} name={n} className="size-8 text-white/80" />
                ))}
              </div>
            </div>
            <div className={`${GLASS} relative overflow-hidden p-6`}>
              <div
                className="pointer-events-none absolute -inset-8 opacity-70"
                style={{
                  background:
                    "radial-gradient(200px 90px at 30% 40%, hsl(var(--blue-400) / 0.18), transparent 70%)",
                }}
              />
              <p className="relative mb-4 text-[0.72rem] uppercase tracking-[0.14em] text-[hsl(var(--blue-400))]">
                Lit · duotone
              </p>
              <div className="relative flex gap-6 text-[hsl(var(--blue-400))]">
                {(
                  [
                    "github",
                    "terminal",
                    "shield-check",
                    "sparkles",
                  ] as IconName[]
                ).map((n) => (
                  <Icon key={n} name={n} weight="duotone" className="size-8" />
                ))}
              </div>
            </div>
          </div>
        </Section>

        {/* 04 — in context */}
        <Section
          n="04"
          title="In context — a real sources row"
          caption="Not a grid — the glyphs doing their job inside the Row primitive, the way the landing's sources band uses them. Source marks stay as logos (Badge); Phosphor carries the utility."
        >
          <div className={`${GLASS} space-y-2 p-5`}>
            <Row
              register="dense"
              leading={
                <Badge
                  variant="info"
                  appearance="light"
                  size="lg"
                  shape="circle"
                  logo="github"
                  aria-hidden
                />
              }
              title="GitHub"
              description="Commits become milestones"
              trailing={
                <Icon
                  name="check"
                  weight="bold"
                  className="size-4 text-[hsl(var(--blue-400))]"
                />
              }
            />
            <Row
              register="dense"
              leading={
                <Badge
                  variant="info"
                  appearance="light"
                  size="lg"
                  shape="circle"
                  logo="terminal"
                  aria-hidden
                />
              }
              title="Terminal · CLI"
              description="Logs your work as you ship"
              trailing={
                <Icon
                  name="check"
                  weight="bold"
                  className="size-4 text-[hsl(var(--blue-400))]"
                />
              }
            />
            <Row
              register="dense"
              leading={
                <Badge
                  variant="info"
                  appearance="light"
                  size="lg"
                  shape="circle"
                  logo="mcp"
                  aria-hidden
                />
              }
              title="AI tools · MCP"
              description="Your co-pilot writes the record"
              trailing={
                <Icon name="arrow-up-right" className="size-4 text-white/40" />
              }
            />
          </div>
        </Section>

        {/* 05 — custom marks */}
        <Section
          n="05"
          title="The branded set — our own marks"
          caption="Authored, geometric, abstract — the second tier, for the four objects that carry the product's meaning. Where an off-the-shelf glyph would read as generic, these read as ours. Blue is the lit node."
        >
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {MARKS.map(({ mark: Mark, label, use }) => (
              <div
                key={label}
                className={`${GLASS} flex flex-col items-center gap-3 p-6 text-center`}
              >
                <span className="text-white/85">
                  <Mark className="size-10" />
                </span>
                <div>
                  <div className="text-[0.9rem] font-medium">{label}</div>
                  <div className="mt-0.5 text-[0.72rem] text-white/45">
                    {use}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Section>
      </div>
    </div>
  );
}

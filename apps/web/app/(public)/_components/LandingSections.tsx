"use client";

import {
  ArrowRight,
  BadgeCheck,
  Check,
  Github,
  Sparkles,
  Terminal,
} from "lucide-react";
import { Link } from "next-view-transitions";
import type { ReactNode } from "react";

import { PixelReveal } from "./PixelReveal";
import type { ProductPush } from "./productRecord";

/**
 * LandingSections — the scroll-based body of the landing, below the hero.
 *
 * One idea + one visual per band, oversized type, generous whitespace, dark
 * register — the bar set by the Mobbin references (Linear / Cursor / GitHub /
 * Graphite). Each band materializes through the pixel-reveal transition on
 * scroll, so the whole page shares one pixel idiom with the hero load reveal.
 *
 * Copy is product-true: the self-filling record, auto-population from the
 * builder's own tools, on-the-record vouches, and the agent-readable twin.
 */

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.22em] text-foreground-tertiary">
      {children}
    </p>
  );
}

function Band({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className="border-t border-border/60 px-6 py-24 md:px-10 md:py-32">
      <PixelReveal
        className={`mx-auto grid w-full max-w-[1100px] items-center gap-12 lg:grid-cols-2 lg:gap-16 ${className ?? ""}`}
        durationMs={900}
      >
        {children}
      </PixelReveal>
    </section>
  );
}

// ── section visuals (polished dark mocks) ───────────────────────────────────

function SourcesVisual() {
  const rows = [
    {
      icon: Terminal,
      label: "Terminal · CLI",
      note: "buffalo save",
      tone: "live",
    },
    {
      icon: Github,
      label: "GitHub",
      note: "12 commits → 1 milestone",
      tone: "live",
    },
    {
      icon: Sparkles,
      label: "AI tools · MCP",
      note: "writing record",
      tone: "building",
    },
  ] as const;
  return (
    <div className="rounded-[1.4rem] border border-white/10 bg-white/[0.04] p-4 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.8)]">
      <div className="mb-3 flex items-center justify-between px-1">
        <span className="text-[12px] font-medium text-white/80">Sources</span>
        <span className="text-[11px] text-white/45">connected once</span>
      </div>
      <div className="flex flex-col gap-2">
        {rows.map(({ icon: Icon, label, note, tone }) => (
          <div
            key={label}
            className="flex items-center gap-3 rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2.5"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/[0.05] text-white/70 ring-1 ring-white/10">
              <Icon className="size-4" strokeWidth={1.8} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-medium text-white">
                {label}
              </span>
              <span className="block truncate font-mono text-[11px] text-white/45">
                {note}
              </span>
            </span>
            <span
              className={
                tone === "live"
                  ? "size-1.5 rounded-full bg-success"
                  : "size-1.5 rounded-full bg-warning"
              }
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function VouchVisual() {
  return (
    <div className="rounded-[1.4rem] border border-white/10 bg-white/[0.04] p-5 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.8)]">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-full bg-success/15 text-[13px] font-semibold text-success">
          AS
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-semibold text-white">
            Alan Soto
          </span>
          <span className="block text-[12px] text-white/50">
            President, MakeOpenSource · UB
          </span>
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-[#2F73F0]/30 bg-[#2F73F0]/12 px-2 py-0.5 text-[11px] font-medium text-[#9dc0ff]">
          <BadgeCheck className="size-3" strokeWidth={2} aria-hidden /> Vouched
        </span>
      </div>
      <p className="mt-4 text-[14px] leading-relaxed text-white/75">
        &ldquo;Saw this ship at our hack night — they took it from a repo to a
        working demo in a weekend. Real work, real fast.&rdquo;
      </p>
      <p className="mt-3 font-mono text-[11px] text-white/40">
        on the record · Buffalo, NY
      </p>
    </div>
  );
}

function AgentVisual() {
  return (
    <div className="overflow-hidden rounded-[1.4rem] border border-white/10 bg-[#0a0d18] shadow-[0_30px_80px_-40px_rgba(0,0,0,0.8)]">
      <div className="flex items-center gap-2 border-b border-white/8 px-4 py-2.5">
        <span className="size-2.5 rounded-full bg-white/15" />
        <span className="size-2.5 rounded-full bg-white/15" />
        <span className="size-2.5 rounded-full bg-white/15" />
        <span className="ml-2 font-mono text-[11px] text-white/45">
          /b/jacobrhinehart/json
        </span>
      </div>
      <pre className="overflow-x-auto px-4 py-4 font-mono text-[12px] leading-relaxed">
        <code>
          <span className="text-white/40">{"{"}</span>
          {"\n  "}
          <span className="text-[#9dc0ff]">&quot;builder&quot;</span>
          <span className="text-white/40">: </span>
          <span className="text-[#a6e2c4]">&quot;Jacob Rhinehart&quot;</span>
          <span className="text-white/40">,</span>
          {"\n  "}
          <span className="text-[#9dc0ff]">&quot;track&quot;</span>
          <span className="text-white/40">: </span>
          <span className="text-[#a6e2c4]">&quot;builder&quot;</span>
          <span className="text-white/40">,</span>
          {"\n  "}
          <span className="text-[#9dc0ff]">&quot;projects&quot;</span>
          <span className="text-white/40">: [</span>
          {"\n    "}
          <span className="text-white/40">{"{ "}</span>
          <span className="text-[#9dc0ff]">&quot;shipped&quot;</span>
          <span className="text-white/40">: </span>
          <span className="text-[#a6e2c4]">&quot;Buffalo events map&quot;</span>
          <span className="text-white/40">,</span>
          {"\n      "}
          <span className="text-[#9dc0ff]">&quot;vouches&quot;</span>
          <span className="text-white/40">: </span>
          <span className="text-[#ffc879]">2</span>
          <span className="text-white/40"> {"}"}</span>
          {"\n  "}
          <span className="text-white/40">]</span>
          {"\n"}
          <span className="text-white/40">{"}"}</span>
        </code>
      </pre>
    </div>
  );
}

export function LandingSections({ pushes = [] }: { pushes?: ProductPush[] }) {
  return (
    <div className="relative bg-background">
      {/* ── the shift: why it matters ── */}
      <section className="border-t border-border/60 px-6 py-28 md:px-10 md:py-36">
        <PixelReveal
          className="mx-auto max-w-[820px] text-center"
          durationMs={950}
        >
          <Eyebrow>The problem</Eyebrow>
          <h2 className="text-balance text-[clamp(1.9rem,4vw,3rem)] font-semibold leading-[1.05] tracking-[-0.02em] text-foreground">
            Your work goes invisible the moment a project ends.
          </h2>
          <p className="mx-auto mt-6 max-w-[58ch] text-[16px] leading-relaxed text-foreground-secondary">
            Repos go quiet. Portfolios go stale. After each hackathon, class, or
            release the trail goes cold — and so does the proof that you built
            it. A résumé lists claims; it can&apos;t show the work or how it
            changed.
          </p>
        </PixelReveal>
      </section>

      {/* ── the record ── */}
      <Band>
        <div>
          <Eyebrow>The record</Eyebrow>
          <h2 className="text-balance text-[clamp(1.7rem,3.4vw,2.6rem)] font-semibold leading-[1.06] tracking-[-0.02em] text-foreground">
            One link that explains everything you&apos;ve built.
          </h2>
          <p className="mt-5 max-w-[46ch] text-[15.5px] leading-relaxed text-foreground-secondary">
            Your record holds the work, the receipts, and who vouched — and
            shows how it changed over time. Send it once; it stays current as
            you keep shipping.
          </p>
          <Link
            href="/b/buffalo-projects"
            className="focus-blue mt-7 inline-flex items-center gap-1.5 text-[14px] font-medium text-foreground transition-colors hover:text-foreground-secondary"
          >
            See a live record
            <ArrowRight className="size-4" strokeWidth={2} aria-hidden />
          </Link>
        </div>
        <div className="lg:pl-6">
          <ProjectRecordTall pushes={pushes} />
        </div>
      </Band>

      {/* ── fills itself ── */}
      <Band className="lg:[&>*:first-child]:order-2">
        <div>
          <Eyebrow>Self-filling</Eyebrow>
          <h2 className="text-balance text-[clamp(1.7rem,3.4vw,2.6rem)] font-semibold leading-[1.06] tracking-[-0.02em] text-foreground">
            It writes itself from your tools.
          </h2>
          <p className="mt-5 max-w-[46ch] text-[15.5px] leading-relaxed text-foreground-secondary">
            Connect your terminal, GitHub, and AI tools once. Commits and
            releases aggregate into milestones — idempotent, no duplicates, no
            hand-editing. And it works without GitHub on day one: paste a repo,
            a link, a doc, or a description.
          </p>
        </div>
        <div className="lg:pr-6">
          <SourcesVisual />
        </div>
      </Band>

      {/* ── vouches ── */}
      <Band>
        <div>
          <Eyebrow>On the record</Eyebrow>
          <h2 className="text-balance text-[clamp(1.7rem,3.4vw,2.6rem)] font-semibold leading-[1.06] tracking-[-0.02em] text-foreground">
            Proof from the people who saw the work.
          </h2>
          <p className="mt-5 max-w-[46ch] text-[15.5px] leading-relaxed text-foreground-secondary">
            Ask a mentor or teammate to vouch. It&apos;s attached to the
            project, on the record, from someone who actually watched you build
            — validation a claim can&apos;t fake.
          </p>
        </div>
        <div className="lg:pl-6">
          <VouchVisual />
        </div>
      </Band>

      {/* ── agent-readable ── */}
      <Band className="lg:[&>*:first-child]:order-2">
        <div>
          <Eyebrow>Agent-readable</Eyebrow>
          <h2 className="text-balance text-[clamp(1.7rem,3.4vw,2.6rem)] font-semibold leading-[1.06] tracking-[-0.02em] text-foreground">
            Built to be read by AI, too.
          </h2>
          <p className="mt-5 max-w-[46ch] text-[15.5px] leading-relaxed text-foreground-secondary">
            Every record has a machine-readable twin and an MCP endpoint, so
            your co-pilot can read and write your shipped work — your record,
            legible to the agents that increasingly do the reading.
          </p>
        </div>
        <div className="lg:pr-6">
          <AgentVisual />
        </div>
      </Band>

      {/* ── closing CTA ── */}
      <section className="border-t border-border/60 px-6 py-28 text-center md:px-10 md:py-36">
        <PixelReveal className="mx-auto max-w-[760px]" durationMs={950}>
          <h2 className="text-balance text-[clamp(2rem,4.4vw,3.2rem)] font-semibold leading-[1.03] tracking-[-0.02em] text-foreground">
            Show what you shipped.
          </h2>
          <p className="mx-auto mt-5 max-w-[52ch] text-[16px] leading-relaxed text-foreground-secondary">
            Start with one project. No account needed to begin, and nothing is
            public until you publish it.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/join"
              className="focus-blue inline-flex h-12 items-center gap-2 rounded-xl bg-foreground px-6 text-[15px] font-semibold text-background transition-opacity hover:opacity-90"
            >
              Start with one project
              <ArrowRight className="size-4" strokeWidth={2} aria-hidden />
            </Link>
            <Link
              href="/b/buffalo-projects"
              className="focus-blue inline-flex h-12 items-center gap-2 rounded-xl border border-border px-6 text-[15px] font-medium text-foreground transition-colors hover:border-border-hover"
            >
              See a live record
            </Link>
          </div>
        </PixelReveal>
      </section>
    </div>
  );
}

// A taller published-record card for the record band (distinct from the hero's
// draft preview): cover, claim, evidence rows, vouch + status.
function ProjectRecordTall({ pushes }: { pushes: ProductPush[] }) {
  const top = pushes.slice(0, 3);
  return (
    <div className="rounded-[1.4rem] border border-white/10 bg-white/[0.04] p-4 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.8)]">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-semibold text-white">
          Buffalo Projects
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2F73F0]/30 bg-[#2F73F0]/12 px-2 py-0.5 text-[11px] font-medium text-[#9dc0ff]">
          <span className="size-1.5 rounded-full bg-success" /> Live
        </span>
      </div>
      <p className="mt-2 text-[12.5px] leading-relaxed text-white/55">
        The work record builders in Buffalo send to get seen.
      </p>
      <div className="mt-3.5 flex flex-col gap-2 border-t border-white/8 pt-3">
        {(top.length > 0
          ? top.map((p) => p.title)
          : ["Buffalo events map", "buffalo-projects-mcp", "JSON twin endpoint"]
        ).map((title, i) => (
          <div key={i} className="flex items-center gap-3 py-1">
            <Check
              className="size-3.5 shrink-0 text-[#7fa9f7]"
              strokeWidth={2.4}
              aria-hidden
            />
            <span className="min-w-0 flex-1 truncate text-[13px] text-white/85">
              {title}
            </span>
            <span className="shrink-0 font-mono text-[11px] text-white/35">
              shipped
            </span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2 border-t border-white/8 pt-3">
        {["Buffalo, NY", "Agent-readable", "Vouched"].map((s) => (
          <span
            key={s}
            className="rounded-full bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-white/60 ring-1 ring-white/10"
          >
            {s}
          </span>
        ))}
      </div>
    </div>
  );
}

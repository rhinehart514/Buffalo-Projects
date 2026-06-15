"use client";

import { ArrowUpRight } from "lucide-react";
import { Link } from "next-view-transitions";
import { useState } from "react";

import { LandingComposer } from "./LandingComposer";
import type { ProductPush } from "./productRecord";

import { Reveal, RevealItem } from "@/components/motion";
import { TheField } from "@/components/visual/TheField";

interface HomeScreenProps {
  pushes?: ProductPush[];
}

// Short, calm "x ago" for the real-proof strip — a settled fact, not a live
// ticking clock. Days/weeks/months; never seconds.
function shippedAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) {
    return "";
  }
  const days = Math.floor((Date.now() - then) / 86_400_000);
  if (days <= 0) {
    return "today";
  }
  if (days === 1) {
    return "yesterday";
  }
  if (days < 7) {
    return `${days}d ago`;
  }
  if (days < 30) {
    return `${Math.floor(days / 7)}w ago`;
  }
  return `${Math.floor(days / 30)}mo ago`;
}

/**
 * The public landing. The brand question carries the top band; below it sits the
 * one move — a centered composer (<LandingComposer/>) where a visitor stacks the
 * sources of what they're building (a repo, a link, a sentence) as typed chips,
 * with no network. "Continue" hands the raw stack to /join, where it's actually
 * parsed and synthesized — the record is built where the product delivers it,
 * never faked here. The composer carries the VT_RECORD continuity name, so it
 * morphs into the /join surface instead of hard-cutting.
 *
 * The real-proof strip shows Buffalo Projects' own shipped work (already fetched
 * server-side from its public record). It renders ONLY when that record is
 * non-empty — honest by construction: no work public yet → nothing shown, never
 * filler.
 */
export function HomeScreen({ pushes = [] }: HomeScreenProps) {
  // The field is now a near-still brand WHISPER — recognition, not ambience.
  // Each real artifact the visitor gives the composer bumps `recognized`, and
  // the field answers with ONE honest blue settle (the "you've been seen"
  // beat). It never settles on its own, so the blue always traces to a real
  // input. Starts at 0 → null flashKey (no settle on load).
  const [recognized, setRecognized] = useState(0);

  return (
    <div className="relative overflow-hidden">
      {/* PRESENCE (recognition, not ambience): a near-still brand whisper that
          settles blue once each time the composer recognizes real work. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[min(100vh,760px)]"
      >
        <TheField intensity={0.05} flashKey={recognized || null} />
      </div>

      <main className="relative mx-auto flex w-full max-w-[1080px] flex-col px-6 py-16">
        {/* ── hero band: the brand question, oversized (on-system) ── */}
        <div className="flex flex-col items-center text-center">
          <p className="mb-7 font-mono text-[11px] uppercase tracking-[0.2em] text-foreground-tertiary">
            Buffalo, NY
          </p>
          <h1 className="max-w-[15ch] text-balance text-[14vw] font-semibold leading-[0.95] tracking-[-0.015em] text-foreground sm:text-[60px] lg:text-[80px]">
            What are you building in Buffalo?
          </h1>
          <p className="mt-6 max-w-[54ch] text-[14px] leading-relaxed text-foreground-secondary">
            Add a repo, a link, or just a sentence. We turn it into a living
            record of what you&apos;ve shipped — the page you send to get seen
            by Buffalo&apos;s builders, mentors, and the people who can pull you
            into what&apos;s next.
          </p>
        </div>

        {/* ── the one move: a composer to stack your sources, then continue ──
            #start is the single advertised front door: the public nav's "Show
            your work" CTA points here, not at /join (which is the continuation). */}
        <div id="start" className="mt-12 w-full scroll-mt-24 lg:mt-16">
          <LandingComposer onRecognize={() => setRecognized((n) => n + 1)} />
        </div>

        {/* Two quiet secondary paths. "See a real record" uses a
            next-view-transitions Link to drive the shared-element morph: the
            preview shell above shares VT_RECORD with the record on
            /b/buffalo-projects, so it navigates as a continuation of the same
            surface, not a fresh load. The sign-up link is the escape hatch for
            anyone who would rather skip the composer and just make an account —
            it enters the one join funnel at the claim step
            (/join?start=account), skipping the paste flow. */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
          <Link
            href="/b/buffalo-projects"
            className="focus-blue inline-flex items-center gap-1 text-[13px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
          >
            See a real record
            <ArrowUpRight
              className="size-3.5"
              strokeWidth={2}
              aria-hidden="true"
            />
          </Link>
          <Link
            href="/join?start=account"
            className="focus-blue inline-flex items-center gap-1 text-[13px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
          >
            Rather just make an account?
            <ArrowUpRight
              className="size-3.5"
              strokeWidth={2}
              aria-hidden="true"
            />
          </Link>
        </div>

        {/* ── real proof: Buffalo Projects' own shipped work (only when present) ── */}
        {pushes.length > 0 && (
          <section className="mx-auto mt-20 w-full max-w-[560px]">
            <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.1em] text-foreground-tertiary">
              Recently shipped on Buffalo Projects
            </p>
            <Reveal whileInView className="flex flex-col">
              {pushes.map((push) => (
                <RevealItem key={push.href}>
                  <a
                    href={push.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="focus-blue group flex items-center gap-3 border-t border-border py-2.5 transition-colors hover:bg-muted/40"
                  >
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-foreground">
                      {push.title}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-foreground-tertiary">
                      {shippedAgo(push.shippedAtIso)}
                    </span>
                    <ArrowUpRight
                      className="size-3.5 shrink-0 text-foreground-tertiary transition-colors group-hover:text-foreground"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </a>
                </RevealItem>
              ))}
            </Reveal>
          </section>
        )}
      </main>
    </div>
  );
}

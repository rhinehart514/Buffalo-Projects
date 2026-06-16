"use client";

import { ArrowUpRight } from "lucide-react";
import { Link } from "next-view-transitions";
import { useState } from "react";

import { LandingComposer } from "./LandingComposer";
import type { ProductPush } from "./productRecord";

import { Reveal, RevealItem } from "@/components/motion";
import { RecordCard, type RecordEvidenceEntry } from "@/components/ui-next";
import { TheField } from "@/components/visual/TheField";

interface HomeScreenProps {
  pushes?: ProductPush[];
}

// A push (Buffalo Projects' own shipped work) → a typed evidence entry on the
// featured record teaser. Each push is a real link, so the kind is `link` and
// the date settles to the calm "x ago" fact. No fabrication: if there are no
// pushes, the teaser renders nothing (the caller gates on `pushes.length`).
function pushToEvidence(push: ProductPush): RecordEvidenceEntry {
  return {
    id: push.href,
    kind: "link",
    title: push.title,
    date: shippedAgo(push.shippedAtIso),
    provenance: "buffaloprojects.com",
    href: push.href,
  };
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
 * Below the move sits the one monumental focal: a featured RecordCard that
 * makes the aspiration concrete — this is what your record BECOMES. It is the
 * product's OWN record (Buffalo Projects builds a record of itself), fed by the
 * same real pushes already fetched server-side, so "what you could become" is
 * shown, not stated. It renders ONLY when that record is non-empty — honest by
 * construction: no work public yet → no focal, never filler.
 */
export function HomeScreen({ pushes = [] }: HomeScreenProps) {
  // The field is a calm brand presence — alive, not ambient noise. It never
  // settles on its own; each real artifact the visitor gives the composer bumps
  // `recognized`, and the field answers with ONE honest blue settle (the
  // "you've been seen" beat), so the blue always traces to a real input. Starts
  // at 0 → null flashKey (no settle on load). Intensity sits just above the old
  // near-dead 0.05 so the canvas reads atmospheric behind the hero — still calm,
  // legibility always wins (TheField masks + caps opacity), but no longer flat.
  const [recognized, setRecognized] = useState(0);
  // Brighten the field by one honest step the moment the visitor's first real
  // artifact is recognized — the canvas warms as the record starts to exist.
  const fieldIntensity = recognized > 0 ? 0.16 : 0.1;

  return (
    <div className="relative overflow-hidden">
      {/* PRESENCE (recognition, not ambience): a near-still brand whisper that
          settles blue once each time the composer recognizes real work. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[min(120vh,920px)]"
      >
        <TheField intensity={fieldIntensity} flashKey={recognized || null} />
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

        {/* One quiet escape hatch. The "see a real record" job now belongs to
            the featured focal below (the record made concrete), so the only
            secondary path here is the account skip — for anyone who would rather
            bypass the composer and just make an account. It enters the one join
            funnel at the claim step (/join?start=account), skipping the paste
            flow. */}
        <div className="mt-8 flex justify-center">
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

        {/* ── the focal: what your record BECOMES ──
            One monumental featured RecordCard, the same object every builder's
            record renders as — here it's the product's OWN record, fed by its
            real pushes (no fabrication). Shown only when that record is
            non-empty: no public work yet → no focal, never filler. The card
            opens IN PLACE to disclose the typed, dated work; the section reveals
            on scroll so the pieces resolve into one record (the "becomes" beat).
            */}
        {pushes.length > 0 && (
          <section className="mx-auto mt-28 w-full max-w-[760px]">
            <Reveal whileInView className="flex flex-col">
              <RevealItem className="mb-7 text-center">
                <p className="eyebrow-strong">What you could become</p>
                <p className="mx-auto mt-2.5 max-w-[46ch] text-[14px] leading-relaxed text-foreground-secondary">
                  Every record reads as one thing — the work, the receipts,
                  who&apos;s vouched. Here&apos;s ours, the way yours will look
                  once it starts filling itself.
                </p>
              </RevealItem>
              <RevealItem>
                <RecordCard
                  variant="featured"
                  mode="preview"
                  title="Buffalo Projects"
                  claim="The work record builders in Buffalo send to get seen — it fills itself from your terminal, GitHub, and AI tools, and shows what actually changed over time."
                  status={["live", "public"]}
                  lastShipped={`Shipped ${shippedAgo(pushes[0]!.shippedAtIso)}`}
                  provenance={{
                    owner: "Buffalo Projects",
                    source: "Public record",
                  }}
                  evidence={pushes.map(pushToEvidence)}
                  evidenceCount={pushes.length}
                  defaultOpen
                  skills={[
                    "Buffalo, NY",
                    "Agent-readable",
                    "On-the-record vouches",
                  ]}
                />
              </RevealItem>
              <RevealItem className="mt-5 text-center">
                <Link
                  href="/b/buffalo-projects"
                  className="focus-blue inline-flex items-center gap-1 text-[13px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
                >
                  See the full record
                  <ArrowUpRight
                    className="size-3.5"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </Link>
              </RevealItem>
            </Reveal>
          </section>
        )}
      </main>
    </div>
  );
}

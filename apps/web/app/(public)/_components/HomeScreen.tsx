"use client";

import { ArrowUpRight, MapPin, Users } from "lucide-react";
import { Link } from "next-view-transitions";

import { CohortWaitlistForm } from "./CohortWaitlistForm";
import { DarkFilmBackdrop } from "./DarkFilmBackdrop";
import { LandingSections } from "./LandingSections";
import type { ProductRecordCard } from "./productRecord";

import { Reveal, RevealItem } from "@/components/motion";
import { Button, Chip, Display } from "@/components/ui-next";

interface HomeScreenProps {
  /** The product's own record — demoted to the proof band lower in the page. */
  recordCard: ProductRecordCard;
}

/**
 * The public landing. Cohort-first (re-centered 2026-06-19): the hero leads with
 * the room — "Building in Buffalo" over the matched-cohort offer — and the one
 * action is the honest cohort waitlist (CohortWaitlistForm), NOT record
 * ingestion. The record is demoted to a later "proof you leave with" band,
 * handled in LandingSections. The composer is intentionally gone: it was wired
 * into record onboarding, so leading with it dropped cohort visitors into the
 * wrong flow.
 *
 * Reworked onto the design system: the headline is the Display primitive, the
 * meta facts are Chips, the secondary links are Button variant="link", and the
 * proof strip rides .glass-surface tokens. The DarkFilmBackdrop stays as the
 * rich dark atmosphere the glass content surfaces need to read (THE GLASS LAW).
 */
export function HomeScreen({ recordCard }: HomeScreenProps) {
  return (
    <div className="relative">
      {/* ── HERO: full-bleed cinematic scene, pulled up under the fixed nav ── */}
      <section className="dark relative -mt-14 flex min-h-[100svh] flex-col overflow-hidden">
        <DarkFilmBackdrop />

        <div className="relative z-10 mx-auto flex w-full max-w-[1200px] flex-1 flex-col justify-center px-6 pt-28 pb-20 md:px-10 lg:pt-24">
          <div className="grid items-center gap-x-10 gap-y-12 lg:grid-cols-12">
            {/* LEFT — the cohort promise */}
            <div className="lg:col-span-7 lg:pr-4">
              <Reveal className="flex flex-col items-start">
                <RevealItem>
                  <Display as="h1" size="xl" className="text-balance">
                    Building in Buffalo
                  </Display>
                </RevealItem>

                <RevealItem>
                  <p className="mt-6 max-w-[46ch] text-[16px] leading-relaxed text-foreground-secondary">
                    Learn and build with people, not alone. A matched cohort of
                    4–6, someone who&apos;s done it in the room every week, your
                    work seen — and a line into the city&apos;s real work, so
                    you keep building here.
                  </p>
                </RevealItem>

                <RevealItem>
                  <div className="mt-6 flex flex-wrap items-center gap-2">
                    <Chip
                      size="sm"
                      icon={<Users strokeWidth={1.8} aria-hidden />}
                    >
                      Matched cohorts of 4–6
                    </Chip>
                    <Chip
                      size="sm"
                      icon={<MapPin strokeWidth={1.8} aria-hidden />}
                    >
                      Buffalo · always free
                    </Chip>
                  </div>
                </RevealItem>

                <RevealItem className="mt-9">
                  <Button
                    asChild
                    variant="link"
                    rightIcon={<ArrowUpRight strokeWidth={2} aria-hidden />}
                  >
                    <Link href="/join?start=account">
                      Rather just claim a handle?
                    </Link>
                  </Button>
                </RevealItem>
              </Reveal>
            </div>

            {/* RIGHT — the honest cohort capture. Renders dark via the .dark
                section tokens; placed directly (no reveal overlay) so the form
                is interactive the moment it paints. */}
            <div className="flex justify-center lg:col-span-5 lg:justify-end">
              <div className="w-full max-w-[420px]">
                <CohortWaitlistForm />
              </div>
            </div>
          </div>
        </div>

        {/* peeking strip — the record, demoted to the proof you leave with */}
        <div className="relative z-10 mx-auto w-full max-w-[1200px] px-6 pb-6 md:px-10">
          <div className="flex items-center justify-between border-t border-border/60 pt-5">
            <span className="text-[14px] font-medium text-foreground">
              The proof you leave with
            </span>
            <Button
              asChild
              variant="link"
              size="sm"
              rightIcon={<ArrowUpRight strokeWidth={2} aria-hidden />}
            >
              <Link href="/b/buffalo-projects">See a live record</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* ── below the fold: the scroll-based body ── */}
      <LandingSections recordCard={recordCard} />
    </div>
  );
}

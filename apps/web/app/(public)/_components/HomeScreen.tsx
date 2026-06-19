"use client";

import { ArrowUpRight, MapPin, Users } from "lucide-react";
import { Link } from "next-view-transitions";

import { CohortWaitlistForm } from "./CohortWaitlistForm";
import { DarkFilmBackdrop } from "./DarkFilmBackdrop";
import { LandingSections } from "./LandingSections";
import type { ProductRecordCard } from "./productRecord";

import { Reveal, RevealItem } from "@/components/motion";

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
                  <h1 className="text-balance text-[clamp(2.5rem,6vw,4.25rem)] font-semibold leading-[0.98] tracking-[-0.02em] text-white">
                    Building in Buffalo
                  </h1>
                </RevealItem>

                <RevealItem>
                  <p className="mt-6 max-w-[46ch] text-[16px] leading-relaxed text-white/70">
                    Learn and build with people, not alone. A matched cohort of
                    4–6, someone who&apos;s done it in the room every week, your
                    work seen — and a line into the city&apos;s real work, so
                    you keep building here.
                  </p>
                </RevealItem>

                <RevealItem>
                  <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-white/55">
                    <span className="inline-flex items-center gap-1.5">
                      <Users
                        className="size-3.5 text-white/45"
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />
                      Matched cohorts of 4–6
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin
                        className="size-3.5 text-white/45"
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />
                      Buffalo · free · not-for-profit
                    </span>
                  </div>
                </RevealItem>

                <RevealItem className="mt-9">
                  <Link
                    href="/join?start=account"
                    className="focus-blue inline-flex items-center gap-1 text-[13px] font-medium text-white/55 transition-colors hover:text-white"
                  >
                    Rather just claim a handle?
                    <ArrowUpRight
                      className="size-3.5"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </Link>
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
          <div className="flex items-center justify-between border-t border-white/10 pt-5">
            <span className="text-[14px] font-medium text-white/80">
              The proof you leave with
            </span>
            <Link
              href="/b/buffalo-projects"
              className="focus-blue inline-flex items-center gap-1 text-[13px] font-medium text-white/60 transition-colors hover:text-white"
            >
              See a live record
              <ArrowUpRight
                className="size-3.5"
                strokeWidth={2}
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>
      </section>

      {/* ── below the fold: the scroll-based body ── */}
      <LandingSections recordCard={recordCard} />
    </div>
  );
}

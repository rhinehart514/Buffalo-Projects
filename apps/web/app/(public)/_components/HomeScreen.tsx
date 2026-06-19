"use client";

import { ArrowUpRight, MapPin, Users } from "lucide-react";
import { Link } from "next-view-transitions";

import { DarkFilmBackdrop, FILM_BASE } from "./DarkFilmBackdrop";
import { LandingComposer } from "./LandingComposer";
import { LandingSections } from "./LandingSections";
import { PixelReveal } from "./PixelReveal";
import type { ProductRecordCard } from "./productRecord";

import { Reveal, RevealItem } from "@/components/motion";
import { RecordCard } from "@/components/ui-next";

interface HomeScreenProps {
  /** The product's own record, shaped into the real featured RecordCard. */
  recordCard: ProductRecordCard;
}

/**
 * The public landing. The hero is an always-dark cinematic band (scoped `.dark`
 * so the nav toggle never lightens it) over a generated dark-film atmosphere —
 * no stock painting. The one move is the glass composer (paste a link, file,
 * screenshot, or description → /join via sessionStorage; carries VT_RECORD so it
 * morphs into /join). To its right is NOT a mock anymore: it is the real
 * `RecordCard` (the shipped keystone) rendering the product's own live record,
 * materializing out of the film through the pixel reveal — the same pixel idiom
 * the page already speaks, now meaning "the record resolves into being."
 *
 * Below the fold: the scroll-based feature bands.
 */
export function HomeScreen({ recordCard }: HomeScreenProps) {
  return (
    <div className="relative">
      {/* ── HERO: full-bleed cinematic scene, pulled up under the fixed nav ── */}
      <section className="dark relative -mt-14 flex min-h-[100svh] flex-col overflow-hidden">
        <DarkFilmBackdrop />

        <div className="relative z-10 mx-auto flex w-full max-w-[1200px] flex-1 flex-col justify-center px-6 pt-28 pb-20 md:px-10 lg:pt-24">
          <div className="grid items-center gap-x-10 gap-y-12 lg:grid-cols-12">
            {/* LEFT — copy + composer */}
            <div className="lg:col-span-7 lg:pr-4">
              <Reveal className="flex flex-col items-start">
                <RevealItem>
                  <h1 className="text-balance text-[clamp(2.5rem,6vw,4.25rem)] font-semibold leading-[0.98] tracking-[-0.02em] text-white">
                    Show what you
                    <br />
                    actually shipped
                  </h1>
                </RevealItem>

                <RevealItem>
                  <p className="mt-6 max-w-[44ch] text-[16px] leading-relaxed text-white/70">
                    Turn any link, file, screenshot, or note into a builder
                    record that fills itself as you work — and that agents can
                    read.
                  </p>
                </RevealItem>

                <RevealItem>
                  <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-white/55">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin
                        className="size-3.5 text-white/45"
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />
                      Built in Buffalo
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users
                        className="size-3.5 text-white/45"
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />
                      Share when ready
                    </span>
                  </div>
                </RevealItem>

                <RevealItem className="mt-9 w-full">
                  <LandingComposer />
                </RevealItem>

                <RevealItem className="mt-4">
                  <Link
                    href="/join?start=account"
                    className="focus-blue inline-flex items-center gap-1 text-[13px] font-medium text-white/55 transition-colors hover:text-white"
                  >
                    Rather just make an account?
                    <ArrowUpRight
                      className="size-3.5"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </Link>
                </RevealItem>
              </Reveal>
            </div>

            {/* RIGHT — the real record, materializing out of the film */}
            <div className="flex justify-center lg:col-span-5 lg:justify-end">
              <div className="w-full max-w-[420px]">
                <PixelReveal fill={FILM_BASE} durationMs={760} block={14}>
                  <RecordCard {...recordCard} />
                </PixelReveal>
              </div>
            </div>
          </div>
        </div>

        {/* peeking strip header — sits at the bottom edge of the first view */}
        <div className="relative z-10 mx-auto w-full max-w-[1200px] px-6 pb-6 md:px-10">
          <div className="flex items-center justify-between border-t border-white/10 pt-5">
            <span className="text-[14px] font-medium text-white/80">
              Projects from Buffalo builders
            </span>
            <Link
              href="/b/buffalo-projects"
              className="focus-blue inline-flex items-center gap-1 text-[13px] font-medium text-white/60 transition-colors hover:text-white"
            >
              See the live record
              <ArrowUpRight
                className="size-3.5"
                strokeWidth={2}
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>
      </section>

      {/* ── below the fold: the scroll-based body (Mobbin-bar feature bands) ── */}
      <LandingSections recordCard={recordCard} />
    </div>
  );
}

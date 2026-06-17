"use client";

import { ArrowUpRight, MapPin, Users } from "lucide-react";
import { Link } from "next-view-transitions";

import { BuffaloDuskBackdrop } from "./BuffaloDuskBackdrop";
import { LandingComposer } from "./LandingComposer";
import { LandingSections } from "./LandingSections";
import { PixelRevealOverlay } from "./PixelRevealOverlay";
import type { ProductPush } from "./productRecord";
import { ProjectRecordPreview } from "./ProjectRecordPreview";

import { Reveal, RevealItem } from "@/components/motion";

interface HomeScreenProps {
  pushes?: ProductPush[];
}

/**
 * The public landing — a cinematic Buffalo-at-dusk hero (BuffaloDuskBackdrop)
 * carrying the one move: a glass composer where a visitor pastes a link, a
 * file, a screenshot, or a description of what they built. "Create project"
 * hands the raw stack to /join (sessionStorage) where the record is actually
 * synthesized — never faked here. The composer carries VT_RECORD, so it morphs
 * into /join instead of hard-cutting.
 *
 * To its right floats the concrete picture of the payoff: a "Project record"
 * draft card (ProjectRecordPreview) — this is what your record becomes. Below
 * the fold, a quiet strip points to real Buffalo builder records.
 */
export function HomeScreen({ pushes = [] }: HomeScreenProps) {
  return (
    <div className="relative">
      {/* signature load transition: a pixel dissolve over the whole hero */}
      <PixelRevealOverlay />

      {/* ── HERO: full-bleed cinematic scene, pulled up under the fixed nav ── */}
      <section className="relative -mt-14 flex min-h-[100svh] flex-col overflow-hidden">
        <BuffaloDuskBackdrop />

        <div className="relative z-10 mx-auto flex w-full max-w-[1200px] flex-1 flex-col justify-center px-6 pt-28 pb-20 md:px-10 lg:pt-24">
          <div className="grid items-center gap-x-10 gap-y-12 lg:grid-cols-12">
            {/* LEFT — copy + composer */}
            <div className="lg:col-span-7 lg:pr-4">
              <Reveal className="flex flex-col items-start">
                <RevealItem>
                  <h1 className="text-balance text-[clamp(2.5rem,6vw,4.25rem)] font-semibold leading-[0.98] tracking-[-0.02em] text-white">
                    Start with
                    <br />
                    what you shipped
                  </h1>
                </RevealItem>

                <RevealItem>
                  <p className="mt-6 max-w-[44ch] text-[16px] leading-relaxed text-white/70">
                    Turn any link, file, screenshot, or note into a project
                    record you can finish and share.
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

            {/* RIGHT — the record you're about to start */}
            <div className="flex justify-center lg:col-span-5 lg:justify-end">
              <Reveal delay={0.28}>
                <RevealItem>
                  <ProjectRecordPreview />
                </RevealItem>
              </Reveal>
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
              View examples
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
      <LandingSections pushes={pushes} />
    </div>
  );
}

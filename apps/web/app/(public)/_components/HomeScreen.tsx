"use client";

import { ArrowRight } from "lucide-react";
import { Link } from "next-view-transitions";

import { Reveal, RevealItem } from "@/components/motion";
import { Button, Display, StatusGlyph } from "@/components/ui-next";

const WEEKLY_RHYTHM = [
  { label: "Bring", detail: "One thing you are building." },
  { label: "Unblock", detail: "Name what is slowing you down." },
  { label: "Commit", detail: "Leave with help and one next move." },
] as const;

/** The public promise, reduced to the first cohort and the work it enables. */
export function HomeScreen() {
  return (
    <div className="dark -mt-14 min-h-[100svh] bg-background text-foreground">
      <section className="mx-auto grid min-h-[100svh] w-full max-w-[1180px] items-center gap-14 px-6 pb-16 pt-28 md:px-10 lg:grid-cols-[1.25fr_0.75fr] lg:gap-24 lg:pt-20">
        <Reveal className="max-w-[760px]">
          <RevealItem>
            <p className="inline-flex items-center gap-2 text-sm font-medium text-foreground-secondary">
              <StatusGlyph status="live" size="sm" aria-hidden />
              The first Buffalo cohort is forming
            </p>
          </RevealItem>

          <RevealItem className="mt-6">
            <Display as="h1" size="xl" className="max-w-[12ch] text-balance">
              Build here, with people who help.
            </Display>
          </RevealItem>

          <RevealItem>
            <p className="mt-7 max-w-[52ch] text-[17px] leading-relaxed text-foreground-secondary">
              A room of 4–6 Buffalo builders who meet weekly to share work,
              unblock each other, and keep shipping. Your work record is what
              you leave with.
            </p>
          </RevealItem>

          <RevealItem className="mt-9">
            <Button
              asChild
              size="lg"
              rightIcon={<ArrowRight strokeWidth={2} aria-hidden />}
            >
              <Link href="/join">Apply to the first cohort</Link>
            </Button>
          </RevealItem>

          <RevealItem>
            <p className="mt-4 text-sm text-foreground-tertiary">
              Recent grads are the first group. GitHub is optional.
            </p>
          </RevealItem>
        </Reveal>

        <div
          id="how-it-works"
          className="scroll-mt-24 border-t border-border lg:border-l lg:border-t-0 lg:pl-10"
        >
          <p className="py-5 text-sm font-semibold text-foreground">
            Every week
          </p>
          <ol className="border-t border-border">
            {WEEKLY_RHYTHM.map((step) => (
              <li
                key={step.label}
                className="grid grid-cols-[5rem_1fr] gap-3 border-b border-border py-5 text-[15px] leading-relaxed"
              >
                <span className="font-medium text-foreground">
                  {step.label}
                </span>
                <span className="text-foreground-secondary">{step.detail}</span>
              </li>
            ))}
          </ol>
          <p className="pt-5 text-sm leading-relaxed text-foreground-tertiary">
            The first room will be matched by the Buffalo Projects team using
            what you are building, where you are stuck, and what you can offer.
          </p>
        </div>
      </section>
    </div>
  );
}

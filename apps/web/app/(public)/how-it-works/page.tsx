import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { CohortWaitlistForm } from "../_components/CohortWaitlistForm";

const SITE_URL = "https://buffaloprojects.com";

const DESCRIPTION =
  "How a Buffalo Projects cohort works: you're matched into a room of 4–6 builders, someone who's done it shows up every week, your work gets seen, and you get a line into the city's real opportunities.";

export const metadata: Metadata = {
  title: "How it works — Buffalo Projects",
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/how-it-works` },
  openGraph: {
    title: "How it works — Buffalo Projects",
    description: DESCRIPTION,
    url: `${SITE_URL}/how-it-works`,
    siteName: "Buffalo Projects",
    type: "website",
    locale: "en_US",
  },
};

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.22em] text-foreground-tertiary">
      {children}
    </p>
  );
}

function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border-t border-border/60 py-10 first:border-t-0 md:grid md:grid-cols-[minmax(0,18rem)_1fr] md:gap-12">
      <h3 className="text-balance text-[clamp(1.3rem,2.6vw,1.8rem)] font-semibold leading-[1.1] tracking-[-0.01em] text-foreground">
        {title}
      </h3>
      <p className="mt-3 max-w-[52ch] text-[15.5px] leading-relaxed text-foreground-secondary md:mt-0">
        {children}
      </p>
    </div>
  );
}

export default function HowItWorksPage() {
  return (
    <div className="bg-background">
      {/* ── hero: the conviction ── */}
      <section className="px-6 pt-28 pb-16 md:px-10 md:pt-36">
        <div className="mx-auto max-w-[860px]">
          <Eyebrow>How it works</Eyebrow>
          <h1 className="text-balance text-[clamp(2.1rem,5vw,3.4rem)] font-semibold leading-[1.04] tracking-[-0.02em] text-foreground">
            You can already show your work. You still build alone. That&apos;s
            the part Buffalo is missing.
          </h1>
          <p className="mt-6 max-w-[58ch] text-[17px] leading-relaxed text-foreground-secondary">
            Buffalo Projects puts you in a room. You get matched into a small
            cohort, someone who&apos;s done it shows up every week, your work
            gets seen by people who can act on it, and you get a real line into
            the city — so you keep building, and keep building here.
          </p>
        </div>
      </section>

      {/* ── the loop, as prose (not a numbered ladder) ── */}
      <section className="px-6 py-16 md:px-10 md:py-24">
        <div className="mx-auto max-w-[980px]">
          <Step title="You get matched into a room of 4–6">
            Tell us what you&apos;re building, what you&apos;re stuck on, and
            what you want to learn next. We pair you with a few other builders
            whose work lines up — close enough to help each other, different
            enough to learn from. Small on purpose: a room you actually know,
            not a feed.
          </Step>
          <Step title="Someone who's done it is in the room, every week">
            Each week a builder or operator who&apos;s already shipped the thing
            you&apos;re trying to ship shows up — not a keynote, a working
            session. Learning by building is brutal alone; it&apos;s a different
            thing entirely when someone a step ahead is in the room with you.
          </Step>
          <Step title="Your work gets seen">
            What you ship is visible to the room and to people who can do
            something with it — mentors, vouchers, the operators who hire. No
            followers, no likes. Belonging here is earned by shipped work and
            showing up, and that&apos;s the only thing that counts.
          </Step>
          <Step title="You get a line into the city">
            The cohort connects you to Buffalo&apos;s real opportunities — the
            events, grants, programs, and people who are actually hiring and
            funding — so the momentum has somewhere to go and the talent the
            city mints has a reason to stay.
          </Step>
          <Step title="You leave with the proof">
            Everything you build fills a record as you go — a shareable proof of
            what you actually shipped, who vouched, and how it grew. It&apos;s
            what you carry out of the room. The room is the point; the record is
            what you keep.
          </Step>
        </div>
      </section>

      {/* ── what it is / isn't (kills the feed/directory misread) ── */}
      <section className="border-t border-border/60 px-6 py-20 md:px-10 md:py-28">
        <div className="mx-auto grid max-w-[980px] gap-12 md:grid-cols-2">
          <div>
            <Eyebrow>What it is</Eyebrow>
            <ul className="space-y-3 text-[15.5px] leading-relaxed text-foreground">
              <li>
                A small room of builders, matched and meeting on a rhythm.
              </li>
              <li>Someone who&apos;s done it, in the room every week.</li>
              <li>
                Your real, shipped work — seen by people who can act on it.
              </li>
              <li>A way to stay in Buffalo and keep building.</li>
            </ul>
          </div>
          <div>
            <Eyebrow>What it isn&apos;t</Eyebrow>
            <ul className="space-y-3 text-[15.5px] leading-relaxed text-foreground-secondary">
              <li>Not a feed, a directory, or another profile to maintain.</li>
              <li>Not a course or a cohort of strangers watching slides.</li>
              <li>Not followers, likes, or vanity metrics.</li>
              <li>Not a one-way ticket out of the city.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* ── the shape of a room (example — no fabricated people) ── */}
      <section className="border-t border-border/60 px-6 py-20 md:px-10 md:py-28">
        <div className="mx-auto max-w-[860px]">
          <Eyebrow>The shape of a room</Eyebrow>
          <h2 className="text-balance text-[clamp(1.6rem,3.2vw,2.3rem)] font-semibold leading-[1.08] tracking-[-0.02em] text-foreground">
            4–6 builders, matched on what they&apos;re working on.
          </h2>
          <p className="mt-5 max-w-[56ch] text-[15.5px] leading-relaxed text-foreground-secondary">
            An example of how a room comes together — not real members; no
            cohort has run yet.
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {[
              "Shipping a first real app, wants to get unstuck on deploys",
              "Knows the backend, wants to learn design",
              "Built hardware, learning to tell the story",
              "Recent grad, strong fundamentals, no group to build with",
              "Civic project, needs people who'll keep showing up",
            ].map((line, i) => (
              <div
                key={i}
                className="rounded-card border border-border bg-card p-4 text-[14px] leading-snug text-foreground-secondary shadow-card"
              >
                <span aria-hidden="true">·</span> {line}
              </div>
            ))}
            <div className="rounded-card border border-dashed border-border bg-muted/40 p-4 text-[14px] leading-snug text-muted-foreground">
              + a weekly speaker who&apos;s done it
            </div>
          </div>
        </div>
      </section>

      {/* ── apply ── */}
      <section className="border-t border-border/60 px-6 py-24 md:px-10 md:py-32">
        <div className="mx-auto grid max-w-[980px] items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div>
            <h2 className="text-balance text-[clamp(1.8rem,3.6vw,2.6rem)] font-semibold leading-[1.05] tracking-[-0.02em] text-foreground">
              A cohort is forming in Buffalo.
            </h2>
            <p className="mt-5 max-w-[46ch] text-[15.5px] leading-relaxed text-foreground-secondary">
              Tell us what you&apos;re building and we&apos;ll reach out when
              the next one opens. It&apos;s free, and we won&apos;t spam you.
            </p>
            <p className="mt-6 inline-flex items-center gap-1.5 text-[14px] font-medium text-foreground-tertiary">
              Building in Buffalo
              <ArrowRight className="size-4" strokeWidth={2} aria-hidden />
            </p>
          </div>
          <div className="lg:pl-6">
            <CohortWaitlistForm />
          </div>
        </div>
      </section>
    </div>
  );
}

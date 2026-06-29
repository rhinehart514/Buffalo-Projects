import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { CohortWaitlistForm } from "../_components/CohortWaitlistForm";

import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardMeta,
  Display,
  Section,
  StatCard,
} from "@/components/ui-next";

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

/** The cohort offer, as four facts the page leads with. */
const COHORT_FACTS = [
  {
    label: "Matched cohort",
    value: "4–6",
    suffix: "builders",
  },
  {
    label: "Someone who's done it",
    value: "Weekly",
    suffix: "speaker",
  },
  {
    label: "Your work, seen",
    value: "By the room",
    suffix: "+ who can act",
  },
  {
    label: "A line into the city",
    value: "Buffalo",
    suffix: "opportunities",
  },
] as const;

/** The loop, told as prose steps (not a numbered ladder). */
const STEPS = [
  {
    title: "You get matched into a room of 4–6",
    body: "Tell us what you're building, what you're stuck on, and what you want to learn next. We pair you with a few other builders whose work lines up — close enough to help each other, different enough to learn from. Small on purpose: a room you actually know, not a feed.",
  },
  {
    title: "Someone who's done it is in the room, every week",
    body: "Each week a builder or operator who's already shipped the thing you're trying to ship shows up — not a keynote, a working session. Learning by building is brutal alone; it's a different thing entirely when someone a step ahead is in the room with you.",
  },
  {
    title: "Your work gets seen",
    body: "What you ship is visible to the room and to people who can do something with it — mentors, vouchers, the operators who hire. No followers, no likes. Belonging here is earned by shipped work and showing up, and that's the only thing that counts.",
  },
  {
    title: "You get a line into the city",
    body: "The cohort connects you to Buffalo's real opportunities — the events, grants, programs, and people who are actually hiring and funding — so the momentum has somewhere to go and the talent the city mints has a reason to stay.",
  },
  {
    title: "You leave with the proof",
    body: "Everything you build fills a record as you go — a shareable proof of what you actually shipped, who vouched, and how it grew. It's what you carry out of the room. The room is the point; the record is what you keep.",
  },
] as const;

const ROOM_MEMBERS = [
  "Shipping a first real app, wants to get unstuck on deploys",
  "Knows the backend, wants to learn design",
  "Built hardware, learning to tell the story",
  "Recent grad, strong fundamentals, no group to build with",
  "Civic project, needs people who'll keep showing up",
] as const;

const WHAT_IT_IS = [
  "A small room of builders, matched and meeting on a rhythm.",
  "Someone who's done it, in the room every week.",
  "Your real, shipped work — seen by people who can act on it.",
  "A way to stay in Buffalo and keep building.",
] as const;

const WHAT_IT_ISNT = [
  "Not a feed, a directory, or another profile to maintain.",
  "Not a course or a cohort of strangers watching slides.",
  "Not followers, likes, or vanity metrics.",
  "Not a one-way ticket out of the city.",
] as const;

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="eyebrow mb-4">{children}</p>;
}

function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border-t border-glass-border py-10 first:border-t-0 md:grid md:grid-cols-[minmax(0,18rem)_1fr] md:gap-12">
      <Display as="h3" size="md" className="text-balance">
        {title}
      </Display>
      <CardDescription className="mt-3 max-w-prose text-[15.5px] leading-relaxed md:mt-0">
        {children}
      </CardDescription>
    </div>
  );
}

export default function HowItWorksPage() {
  return (
    <div className="bg-background">
      {/* ── hero: the conviction ── */}
      <Section maxWidth="xl" padding="none" className="pt-28 pb-16 md:pt-36">
        <div className="max-w-[860px]">
          <Eyebrow>How it works</Eyebrow>
          <Display as="h1" size="xl" className="text-balance">
            You can already show your work. You still build alone. That&apos;s
            the part Buffalo is missing.
          </Display>
          <p className="mt-6 max-w-[58ch] text-[17px] leading-relaxed text-foreground-secondary">
            Buffalo Projects puts you in a room. You get matched into a small
            cohort, someone who&apos;s done it shows up every week, your work
            gets seen by people who can act on it, and you get a real line into
            the city — so you keep building, and keep building here.
          </p>
          {/* the cohort offer, as four facts */}
          <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {COHORT_FACTS.map((fact) => (
              <StatCard
                key={fact.label}
                layout="stacked"
                surface="glass"
                label={fact.label}
                value={fact.value}
                suffix={fact.suffix}
              />
            ))}
          </div>
        </div>
      </Section>

      {/* ── the loop, as prose (not a numbered ladder) ── */}
      <Section maxWidth="xl" padding="lg">
        <div className="max-w-[980px]">
          {STEPS.map((step) => (
            <Step key={step.title} title={step.title}>
              {step.body}
            </Step>
          ))}
        </div>
      </Section>

      {/* ── what it is / isn't (kills the feed/directory misread) ── */}
      <Section maxWidth="xl" padding="lg">
        <div className="grid max-w-[980px] gap-6 md:grid-cols-2">
          <Card variant="panel" padding="lg" radius="xl">
            <CardHeader>
              <CardMeta>What it is</CardMeta>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-3">
                {WHAT_IT_IS.map((line) => (
                  <li key={line} className="leading-relaxed text-foreground">
                    {line}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          <Card variant="note" padding="lg" radius="xl">
            <CardHeader>
              <CardMeta>What it isn&apos;t</CardMeta>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-3">
                {WHAT_IT_ISNT.map((line) => (
                  <li
                    key={line}
                    className="leading-relaxed text-foreground-secondary"
                  >
                    {line}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </Section>

      {/* ── the shape of a room (example — no fabricated people) ── */}
      <Section maxWidth="xl" padding="lg">
        <div className="max-w-[860px]">
          <Eyebrow>The shape of a room</Eyebrow>
          <Display as="h2" size="lg" className="text-balance">
            4–6 builders, matched on what they&apos;re working on.
          </Display>
          <p className="mt-5 max-w-[56ch] text-[15.5px] leading-relaxed text-foreground-secondary">
            An example of how a room comes together — not real members; no
            cohort has run yet.
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {ROOM_MEMBERS.map((line) => (
              <Card key={line} variant="default" padding="sm" radius="lg">
                <CardDescription className="leading-snug">
                  {line}
                </CardDescription>
              </Card>
            ))}
            <Card
              variant="success"
              padding="sm"
              radius="lg"
              className="flex items-center"
            >
              <Badge variant="success" appearance="light" size="md">
                + a weekly speaker who&apos;s done it
              </Badge>
            </Card>
          </div>
        </div>
      </Section>

      {/* ── apply ── */}
      <Section maxWidth="xl" padding="lg" className="pb-24 md:pb-32">
        <div className="grid max-w-[980px] items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div>
            <Display as="h2" size="lg" className="text-balance">
              A cohort is forming in Buffalo.
            </Display>
            <p className="mt-5 max-w-[46ch] text-[15.5px] leading-relaxed text-foreground-secondary">
              Tell us what you&apos;re building and we&apos;ll reach out when
              the next one opens. It&apos;s free, and we won&apos;t spam you.
            </p>
            <div className="mt-6">
              <Badge variant="secondary" appearance="light" size="md">
                Building in Buffalo
                <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden />
              </Badge>
            </div>
          </div>
          <div className="lg:pl-6">
            <CohortWaitlistForm />
          </div>
        </div>
      </Section>
    </div>
  );
}

import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { CohortInterestForm } from "./CohortInterestForm";

import { Button, Display, Section } from "@/components/ui-next";
import {
  IN_PERSON_COHORT,
  IN_PERSON_COHORT_FACTS,
} from "@/constants/inPersonCohort";

const ROOM_STEPS = [
  {
    title: "Bring what you’re learning or building with AI.",
    body: "A question, bottleneck, decision, project, or problem. You do not need a finished project.",
  },
  {
    title: "Work through it together.",
    body: "Compare notes, try things, ask for help, and offer what you know.",
  },
  {
    title: "Leave with a clearer next step.",
    body: "The point is useful progress, not a preset curriculum or a pitch.",
  },
] as const;

/** Buffalo Projects' public entry point and first-room interest form. */
export function HomeScreen() {
  return (
    <div className="-mt-14 min-h-screen bg-black text-foreground">
      <section>
        <div className="mx-auto grid w-full max-w-6xl gap-12 px-6 pb-16 pt-32 md:px-8 md:pb-20 md:pt-40 lg:grid-cols-[1.42fr_0.58fr] lg:items-end">
          <div>
            <p className="eyebrow">Buffalo Projects</p>
            <Display as="h1" size="xl" className="mt-6 max-w-[860px]">
              Build in Buffalo. Find your people.
            </Display>
            <p className="mt-7 max-w-[650px] text-[17px] leading-relaxed text-foreground-secondary md:text-lg">
              Buffalo Projects is preparing a{" "}
              {IN_PERSON_COHORT.cost.toLowerCase()}{" "}
              {IN_PERSON_COHORT.format.toLowerCase()} at{" "}
              {IN_PERSON_COHORT.place} for{" "}
              {IN_PERSON_COHORT.capacity.toLowerCase()} learning and building
              with AI.
            </p>
            <div className="mt-8">
              <Button asChild size="lg" rightIcon={<ArrowRight />}>
                <a href="#interest">Register interest</a>
              </Button>
            </div>
          </div>

          <div>
            <p className="mb-4 text-sm font-semibold text-foreground">
              A planned first room.
            </p>
            <p className="mb-5 text-sm leading-relaxed text-foreground-secondary">
              We intend to meet twice monthly from 5–8 PM. Dates are not
              announced yet. Beginners are welcome. There are no pitches and no
              paid funnel.
            </p>
            <dl className="border-y border-border py-2">
              {IN_PERSON_COHORT_FACTS.map(([label, value]) => (
                <div
                  key={label}
                  className="grid grid-cols-[6rem_1fr] gap-4 border-b border-border py-4 last:border-b-0"
                >
                  <dt className="text-xs text-foreground-tertiary">{label}</dt>
                  <dd className="text-sm font-medium leading-relaxed text-foreground">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <Section id="mission" maxWidth="2xl" padding="md">
        <div className="grid gap-8 border-t border-border pt-10 lg:grid-cols-[0.72fr_1.28fr] lg:gap-12">
          <p className="eyebrow">Why Buffalo Projects</p>
          <div>
            <Display as="h2" size="lg" className="max-w-[800px]">
              Help Buffalo builders find each other and move real work forward.
            </Display>
            <p className="mt-7 max-w-[680px] text-sm leading-relaxed text-foreground-secondary">
              Buffalo Projects makes the work visible, brings people together,
              and creates more chances to build alongside one another.
            </p>
          </div>
        </div>
      </Section>

      <Section id="cohorts" maxWidth="2xl" padding="md">
        <div className="grid gap-8 border-t border-border pt-10 lg:grid-cols-[0.72fr_1.28fr] lg:gap-12">
          <div>
            <p className="eyebrow">The first room</p>
            <h2 className="mt-4 max-w-[14ch] text-xl font-semibold leading-snug text-foreground">
              A working room, not a class.
            </h2>
            <p className="mt-3 max-w-[32ch] text-sm leading-relaxed text-foreground-secondary">
              Bring a question, project, or problem. The room is for learning
              and building together.
            </p>
          </div>
          <ol className="border-t border-border">
            {ROOM_STEPS.map((step, index) => (
              <li
                key={step.title}
                className="grid gap-2 border-b border-border py-5 sm:grid-cols-[2rem_1fr_1.1fr] sm:gap-6"
              >
                <span className="text-xs tabular-nums text-foreground-tertiary">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="text-base font-semibold text-foreground">
                  {step.title}
                </h3>
                <p className="max-w-[48ch] text-sm leading-relaxed text-foreground-secondary">
                  {step.body}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      <Section id="interest" maxWidth="2xl" padding="md">
        <div className="grid gap-8 border-t border-border pt-10 lg:grid-cols-[0.72fr_1.28fr] lg:gap-12">
          <div>
            <p className="eyebrow">Register interest</p>
            <Display as="h2" size="md" className="mt-5 max-w-[13ch]">
              Join the list for the first room.
            </Display>
            <p className="mt-5 max-w-[38ch] text-sm leading-relaxed text-foreground-secondary">
              Tell us what you’re learning or building with AI and which
              evenings may work. We’ll email you when a date is ready. This is
              not an application and does not reserve a seat.
            </p>
          </div>
          <div className="border-t border-border pt-7 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <CohortInterestForm />
          </div>
        </div>
      </Section>

      <Section id="buffalo-calendar" maxWidth="2xl" padding="sm">
        <div className="grid gap-5 border-t border-border pt-8 md:grid-cols-[0.72fr_1.28fr] md:gap-12">
          <h2 className="text-base font-semibold text-foreground">
            Looking for something sooner?
          </h2>
          <div>
            <p className="max-w-[620px] text-sm leading-relaxed text-foreground-secondary">
              See upcoming meetups, talks, and build events around Western New
              York while we prepare the first Buffalo Projects room.
            </p>
            <Link
              href="/events"
              className="focus-blue mt-4 inline-flex items-center gap-1 border-b border-foreground-secondary pb-1 text-sm font-semibold text-foreground transition-colors hover:border-foreground"
            >
              See the Buffalo calendar
              <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        </div>
      </Section>
    </div>
  );
}

import Link from "next/link";

import { OPEN_COHORT_FAQ } from "../openCohortFaq";

import { CohortInterestForm } from "./CohortInterestForm";

import { Button, Display, Section } from "@/components/ui";
import { IN_PERSON_COHORT } from "@/constants/inPersonCohort";

/** Buffalo Projects' public front door and Open Cohorts interest intake. */
export function HomeScreen() {
  return (
    <div className="min-h-screen bg-black text-foreground">
      <Section
        maxWidth="2xl"
        padding="none"
        className="grid min-h-[calc(100svh-3.5rem)] content-center py-10 sm:py-16 lg:py-20"
      >
        <div className="max-w-[900px]">
          <p className="text-sm font-semibold text-foreground">
            Open Cohorts · Planning now
          </p>
          <Display as="h1" size="xl" className="mt-4 max-w-[780px] sm:mt-6">
            Move a real project forward, in Buffalo.
          </Display>
          <p className="mt-5 max-w-[650px] text-[17px] leading-relaxed text-foreground-secondary sm:mt-7 md:text-lg">
            A free, in-person working room for people making things with
            software, hardware, AI, or whatever the project needs. Beginners and
            unfinished ideas are welcome.
          </p>
          <div className="mt-8 sm:mt-10">
            <p className="text-lg font-semibold text-foreground">
              {IN_PERSON_COHORT.place}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-foreground-secondary">
              {IN_PERSON_COHORT.cost} · {IN_PERSON_COHORT.format} ·{" "}
              {IN_PERSON_COHORT.cadence} · {IN_PERSON_COHORT.time}
            </p>
            <p className="mt-2 text-sm text-foreground-tertiary">
              {IN_PERSON_COHORT.status}.
            </p>
          </div>
          <div className="mt-7 sm:mt-8">
            <Button asChild size="lg" className="min-h-11">
              <a href="#interest">Register interest</a>
            </Button>
          </div>
          <p className="mt-4 max-w-[560px] text-sm leading-relaxed text-foreground-secondary sm:mt-5">
            No pitches. No paid funnel. Your work stays yours.
          </p>
        </div>
      </Section>

      <Section id="room" maxWidth="2xl" padding="md">
        <div className="grid gap-8 border-t border-border pt-10 lg:grid-cols-[0.72fr_1.28fr] lg:gap-12">
          <h2 className="max-w-[14ch] text-xl font-semibold leading-snug text-foreground">
            A room for people who make things.
          </h2>
          <div className="max-w-[720px] space-y-5 text-[15px] leading-relaxed text-foreground-secondary">
            <p>
              Bring a project, a question, or simply something you want to
              learn. Most of the session is for trying things, comparing notes,
              and asking for help when it is useful.
            </p>
            <p>
              The shared expectation is progress: show what changed, ask for
              help, and return with a new problem to solve. Software, hardware,
              automation, research, and local business tools all belong.
            </p>
          </div>
        </div>
      </Section>

      <Section id="faq" maxWidth="2xl" padding="md">
        <div className="grid gap-8 border-t border-border pt-10 lg:grid-cols-[0.72fr_1.28fr] lg:gap-12">
          <h2 className="max-w-[14ch] text-xl font-semibold leading-snug text-foreground">
            Questions about the planned Open Cohort.
          </h2>
          <div className="max-w-[720px] divide-y divide-border">
            {OPEN_COHORT_FAQ.map((item) => (
              <div key={item.q} className="py-5 first:pt-0 last:pb-0">
                <h3 className="text-base font-semibold leading-snug text-foreground">
                  {item.q}
                </h3>
                <p className="mt-2 text-[15px] leading-relaxed text-foreground-secondary">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </Section>

      <Section id="interest" maxWidth="2xl" padding="lg">
        <div className="grid gap-10 border-t border-border pt-10 lg:grid-cols-[0.72fr_1.28fr] lg:gap-12">
          <div>
            <Display as="h2" size="md" className="max-w-[12ch]">
              Register interest.
            </Display>
            <p className="mt-5 max-w-[38ch] text-sm leading-relaxed text-foreground-secondary">
              Register with your email first. We’ll ask optional planning
              questions only after your interest is saved.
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
            Other things happening in Buffalo
          </h2>
          <div>
            <p className="max-w-[660px] text-sm leading-relaxed text-foreground-secondary">
              The Buffalo calendar lists meetups, talks, and build events run by
              organizations around Western New York. Buffalo Projects does not
              operate those events.
            </p>
            <Link
              href="/events"
              className="focus-blue mt-4 inline-flex min-h-11 items-center border-b border-foreground-secondary text-sm font-semibold text-foreground transition-colors hover:border-foreground"
            >
              See the Buffalo calendar
            </Link>
          </div>
        </div>
      </Section>
    </div>
  );
}

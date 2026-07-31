import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { CohortInterestForm } from "./CohortInterestForm";

const PLANNED_FORMAT = [
  ["Cost", "Free"],
  ["Place", "469 Franklin Makerspace"],
  ["Room", "12 participants"],
  ["Time", "5 to 8 PM"],
  ["Rhythm", "Eventually, twice monthly"],
] as const;

/** Public launch surface for Open Cohorts. Dates remain explicitly unset. */
export function HomeScreen() {
  return (
    <div className="-mt-14 min-h-screen bg-black text-white">
      <section className="mx-auto w-full max-w-[1180px] px-6 pb-16 pt-32 md:px-10 md:pb-24 md:pt-40">
        <p className="text-sm font-semibold tracking-tight text-white">
          Buffalo Projects Open Cohorts
        </p>
        <h1 className="mt-7 max-w-[900px] text-balance text-[clamp(3.25rem,9vw,7.75rem)] font-semibold leading-[0.9] tracking-[-0.06em] text-white">
          Learn and build with AI, together.
        </h1>
        <p className="mt-8 max-w-[640px] text-[17px] leading-relaxed text-white/70 md:text-lg">
          Free, in-person working sessions in Buffalo. Bring something you want
          to learn or build. Beginners are welcome. We share the trial and error
          instead of pretending anyone has it figured out.
        </p>
        <a
          href="#interest"
          className="mt-8 inline-flex border-b border-white pb-1 text-sm font-semibold text-white transition-colors hover:border-white/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          Tell us you’re interested
        </a>
      </section>

      <section
        id="format"
        aria-labelledby="format-heading"
        className="border-t border-white/20"
      >
        <div className="mx-auto grid w-full max-w-[1180px] gap-10 px-6 py-16 md:grid-cols-[1fr_1.35fr] md:px-10 md:py-20">
          <div>
            <h2 id="format-heading" className="text-xl font-semibold">
              The planned format
            </h2>
            <p className="mt-3 max-w-[34ch] text-sm leading-relaxed text-white/60">
              Interest intake is open. Dates are not set yet. We’ll email when
              there is a concrete first session to share.
            </p>
          </div>
          <dl className="border-t border-white/20">
            {PLANNED_FORMAT.map(([label, value]) => (
              <div
                key={label}
                className="grid grid-cols-[7rem_1fr] gap-4 border-b border-white/20 py-4 text-sm md:grid-cols-[10rem_1fr] md:text-base"
              >
                <dt className="text-white/50">{label}</dt>
                <dd className="font-medium text-white">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="how-it-works" className="border-t border-white/20">
        <div className="mx-auto grid w-full max-w-[1180px] gap-10 px-6 py-16 md:grid-cols-[1fr_1.35fr] md:px-10 md:py-20">
          <h2 className="text-xl font-semibold">What happens in the room</h2>
          <div className="grid gap-8 sm:grid-cols-3">
            <div>
              <p className="text-sm font-semibold">Bring a real question</p>
              <p className="mt-2 text-sm leading-relaxed text-white/60">
                Start with the thing you actually want to understand or make.
              </p>
            </div>
            <div>
              <p className="text-sm font-semibold">Work in the open</p>
              <p className="mt-2 text-sm leading-relaxed text-white/60">
                Try tools, compare approaches, get stuck, and help each other
                through it.
              </p>
            </div>
            <div>
              <p className="text-sm font-semibold">Leave with progress</p>
              <p className="mt-2 text-sm leading-relaxed text-white/60">
                The point is useful learning and work. No pitches. No sales
                funnel.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="interest" className="border-t border-white/20">
        <div className="mx-auto grid w-full max-w-[1180px] gap-10 px-6 py-16 md:grid-cols-[1fr_1.35fr] md:px-10 md:py-20">
          <div>
            <h2 className="text-xl font-semibold">Interested?</h2>
            <p className="mt-3 max-w-[36ch] text-sm leading-relaxed text-white/60">
              Share your email and, optionally, what you want to explore. No
              account and no application.
            </p>
          </div>
          <CohortInterestForm />
        </div>
      </section>

      <section id="buffalo-calendar" className="border-t border-white/20">
        <div className="mx-auto grid w-full max-w-[1180px] gap-8 px-6 py-12 md:grid-cols-[1fr_1.35fr] md:px-10 md:py-14">
          <div>
            <h2 className="text-base font-semibold">Building before then?</h2>
          </div>
          <div>
            <p className="max-w-[620px] text-sm leading-relaxed text-white/60">
              Browse a sourced calendar of other builder events around Buffalo.
              Each event is run by its listed host. Buffalo Projects is not
              affiliated with or endorsing those events unless explicitly
              stated.
            </p>
            <Link
              href="/events"
              className="mt-4 inline-flex items-center gap-1 border-b border-white pb-1 text-sm font-semibold text-white transition-colors hover:border-white/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              View the independent Buffalo calendar
              <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      <section className="border-t border-white/20">
        <div className="mx-auto grid w-full max-w-[1180px] gap-8 px-6 py-12 md:grid-cols-[1fr_1.35fr] md:px-10 md:py-14">
          <h2 className="text-base font-semibold">Built with the community</h2>
          <p className="max-w-[620px] text-sm leading-relaxed text-white/60">
            The code is MIT-licensed today. If useful and reusable community
            software grows from the sessions, we intend to keep it open source.
          </p>
        </div>
      </section>
    </div>
  );
}

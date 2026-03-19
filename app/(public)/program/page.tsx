import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Program — Buffalo Projects",
  description:
    "A free 5-week builder accelerator. Weekly sessions, pods, mentors, and Demo Day. Open to founders, operators, and anyone building something real.",
  openGraph: {
    title: "Program — Buffalo Projects",
    description:
      "A free 5-week builder accelerator in Buffalo, NY. Ship your project with a cohort behind you.",
    type: "website",
  },
};

const WEEKS = [
  { num: 1, title: "Idea", focus: "Define your project and validate the problem." },
  { num: 2, title: "Validate", focus: "Talk to users. Gather evidence that the problem matters." },
  { num: 3, title: "Build", focus: "Ship the first working version." },
  { num: 4, title: "Refine", focus: "Iterate based on feedback. Polish the rough edges." },
  { num: 5, title: "Demo Day", focus: "Present what you built to the community." },
];

const LAYERS = [
  {
    label: "Weekly Sessions",
    desc: "The whole cohort meets once a week. You share what you shipped, what broke, and what you learned.",
  },
  {
    label: "Pods",
    desc: "Small groups of 4-6 builders. Your accountability crew for the full 5 weeks.",
  },
  {
    label: "Office Hours",
    desc: "Daily drop-in sessions. Show up when you're stuck.",
  },
  {
    label: "Mentors",
    desc: "Opt-in sessions on niche topics with people who've done it. Practical feedback, not lectures.",
    href: "/mentor",
  },
];

export default function ProgramPage() {
  return (
    <div className="min-h-screen bg-[#09090b] text-white selection:bg-blue-400/20">
      {/* Hero */}
      <section className="px-6 pb-16 pt-32 md:px-12 lg:px-20">
        <p className="mb-4 font-mono text-xs uppercase tracking-[0.3em] text-blue-400/70">
          Spring 2026 &middot; Cohort 1
        </p>
        <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight md:text-6xl">
          The program is free.
          <br />
          <span className="text-white/50">The momentum isn&apos;t optional.</span>
        </h1>
        <p className="mt-6 max-w-xl text-base leading-relaxed text-white/60 md:text-lg">
          Five weeks. One project. A cohort of builders pushing you forward. You
          leave with something you shipped — not a certificate.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Link
            href="/apply"
            className="inline-flex items-center gap-2 rounded-full bg-blue-500 px-7 py-3 text-sm font-medium text-white transition-all hover:brightness-110"
          >
            Join the next cohort <span>→</span>
          </Link>
          <Link
            href="/curriculum"
            className="text-sm text-white/50 transition-colors hover:text-white/80"
          >
            View curriculum
          </Link>
        </div>
      </section>

      {/* How it works */}
      <section className="border-t border-white/[0.06] px-6 py-20 md:px-12 md:py-28 lg:px-20">
        <p className="mb-10 font-mono text-xs uppercase tracking-[0.3em] text-blue-400/70">
          How it works
        </p>
        <div className="max-w-2xl space-y-0">
          {LAYERS.map((layer, i) => (
            <div
              key={layer.label}
              className={`py-8 ${i < LAYERS.length - 1 ? "border-b border-white/[0.06]" : ""}`}
            >
              <h3 className="text-xl font-semibold text-white md:text-2xl">
                {layer.label}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/60 md:text-base">
                {layer.desc}
              </p>
              {layer.href && (
                <Link
                  href={layer.href}
                  className="mt-3 inline-flex items-center gap-1 text-sm text-white/40 transition-colors hover:text-blue-400"
                >
                  Become a mentor <span>→</span>
                </Link>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 5-week arc */}
      <section className="border-t border-white/[0.06] px-6 py-20 md:px-12 md:py-28 lg:px-20">
        <p className="mb-10 font-mono text-xs uppercase tracking-[0.3em] text-blue-400/70">
          5-week arc
        </p>
        <div className="grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-5">
          {WEEKS.map((w) => (
            <div
              key={w.num}
              className="rounded-lg border border-white/[0.08] bg-white/[0.02] p-5"
            >
              <p className="font-mono text-xs text-white/40">Week {w.num}</p>
              <p className="mt-1 text-sm font-semibold text-white">{w.title}</p>
              <p className="mt-2 text-xs leading-relaxed text-white/50">
                {w.focus}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Two tracks */}
      <section className="border-t border-white/[0.06] px-6 py-20 md:px-12 md:py-28 lg:px-20">
        <p className="mb-10 font-mono text-xs uppercase tracking-[0.3em] text-blue-400/70">
          Two tracks
        </p>
        <div className="grid max-w-3xl grid-cols-1 gap-4 md:grid-cols-2">
          <Link
            href="/curriculum/builder"
            className="group rounded-xl border border-white/[0.08] bg-white/[0.02] p-8 transition-all hover:border-blue-500/30 hover:bg-blue-500/[0.04]"
          >
            <p className="font-mono text-xs text-blue-400/70">Builder Track</p>
            <h3 className="mt-2 text-xl font-bold text-white">
              Ship a product
            </h3>
            <p className="mt-2 text-sm text-white/50">
              Validate your idea, build in public, pitch at Demo Day.
            </p>
          </Link>
          <Link
            href="/curriculum/operator"
            className="group rounded-xl border border-white/[0.08] bg-white/[0.02] p-8 transition-all hover:border-blue-500/30 hover:bg-blue-500/[0.04]"
          >
            <p className="font-mono text-xs text-blue-400/70">
              Operator Track
            </p>
            <h3 className="mt-2 text-xl font-bold text-white">
              Solve a real problem
            </h3>
            <p className="mt-2 text-sm text-white/50">
              Automate a workflow, redesign a process, show the impact.
            </p>
          </Link>
        </div>
      </section>

      {/* Cost + CTA */}
      <section className="border-t border-white/[0.06] bg-white/[0.01] px-6 py-20 md:px-12 md:py-28 lg:px-20">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-bold tracking-tight text-white md:text-4xl">
            Completely free. No catch.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-white/60">
            No tuition. No equity. No hidden fees. Buffalo Projects is free
            because building shouldn&apos;t cost money — it should cost effort.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href="/apply"
              className="inline-flex items-center gap-2 rounded-full bg-blue-500 px-7 py-3 text-sm font-medium text-white transition-all hover:brightness-110"
            >
              Join <span>→</span>
            </Link>
            <Link
              href="/mentor"
              className="text-sm text-white/50 transition-colors hover:text-white/80"
            >
              Become a mentor
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

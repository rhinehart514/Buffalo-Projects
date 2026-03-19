import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Curriculum — Buffalo Projects",
  description:
    "Two tracks: Builder and Operator. 5 weeks. Free. Weekly sessions, daily office hours, Mentor Days.",
};

const tracks = [
  {
    title: "Builder Track",
    desc: "You have an idea. Go from concept to working product with real users in 5 weeks.",
    href: "/curriculum/builder",
    weeks: "5 weeks",
    outcome: "Live product + Demo Day pitch",
    letter: "B",
  },
  {
    title: "Operator Track",
    desc: "Learn AI tools, automation, and no-code. Build a portfolio project you can show anyone.",
    href: "/curriculum/operator",
    weeks: "5 weeks",
    outcome: "Portfolio project + Showcase",
    letter: "O",
  },
];

export default function CurriculumPage() {
  return (
    <div className="min-h-screen px-6 md:px-12 lg:px-20 pb-32 pt-32">
      <div className="max-w-5xl">
        <p className="font-mono text-xs tracking-[0.3em] uppercase text-blue-400/70">
          Curriculum
        </p>
        <h1 className="mt-4 text-4xl md:text-6xl font-bold tracking-tight text-white">
          5 weeks. Two tracks.
        </h1>
        <p className="mt-6 max-w-lg text-base md:text-lg leading-relaxed text-white/60">
          This is a working draft — not a locked syllabus. We refine it based on
          what each cohort actually needs.
        </p>

        <Link
          href="/apply"
          className="mt-8 inline-flex items-center gap-2 rounded-full bg-blue-500 px-6 py-3 text-sm font-medium text-white transition-all hover:brightness-110 hover:scale-[1.02] active:scale-[0.98]"
        >
          Apply now
          <span aria-hidden>→</span>
        </Link>

        {/* Program details */}
        <div className="mt-12 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-5">
            <p className="text-[10px] font-mono text-white/55 uppercase tracking-wider mb-1">
              Cost
            </p>
            <p className="text-lg font-bold text-white">Free</p>
          </div>
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-5">
            <p className="text-[10px] font-mono text-white/55 uppercase tracking-wider mb-1">
              Duration
            </p>
            <p className="text-lg font-bold text-white">5 weeks</p>
          </div>
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-5">
            <p className="text-[10px] font-mono text-white/55 uppercase tracking-wider mb-1">
              Time
            </p>
            <p className="text-lg font-bold text-white">3-5 hrs/wk</p>
          </div>
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-5">
            <p className="text-[10px] font-mono text-white/55 uppercase tracking-wider mb-1">
              Format
            </p>
            <p className="text-lg font-bold text-white">Hybrid</p>
            <p className="text-[10px] text-white/50">Weekly sessions + async</p>
          </div>
        </div>

        <div className="mt-16 md:mt-20 grid gap-4 md:grid-cols-2">
          {tracks.map((t) => (
            <Link
              key={t.title}
              href={t.href}
              className="group relative rounded-xl border border-white/[0.06] bg-white/[0.02] p-8 md:p-10 transition-all duration-300 hover:border-blue-500/30 hover:bg-blue-500/[0.04] flex flex-col justify-between min-h-[260px]"
            >
              <div className="absolute top-6 right-8">
                <span className="text-[7rem] font-black leading-none text-white/[0.03] select-none">
                  {t.letter}
                </span>
              </div>
              <div>
                <span className="inline-block text-xs font-mono text-blue-400/70 mb-2">
                  {t.title}
                </span>
              </div>
              <div className="relative z-10">
                <p className="text-sm leading-relaxed text-white/60">
                  {t.desc}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <span className="text-xs font-mono px-3 py-1 rounded-full bg-blue-500/10 text-blue-400">
                    {t.outcome}
                  </span>
                  <span className="text-xs text-white/40">{t.weeks}</span>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-sm text-white/40 group-hover:text-blue-400 transition-colors">
                  See what&rsquo;s ahead
                  <span className="inline-block transition-transform group-hover:translate-x-0.5">
                    →
                  </span>
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

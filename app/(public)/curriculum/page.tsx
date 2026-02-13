import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Curriculum — Buffalo Projects",
  description:
    "Two tracks: Builder and Operator. 10 weeks of hands-on learning. Free and open.",
};

const tracks = [
  {
    emoji: "🔨",
    title: "Builder Track",
    desc: "Ship a product. Get 100 users. Present at Demo Day.",
    href: "/curriculum/builder",
    weeks: "10 weeks",
    outcome: "Live product + Demo Day pitch",
  },
  {
    emoji: "⚡",
    title: "Operator Track",
    desc: "Learn AI-native skills. Build a portfolio project. Showcase it.",
    href: "/curriculum/operator",
    weeks: "10 weeks",
    outcome: "Portfolio project + Showcase",
  },
];

export default function CurriculumPage() {
  return (
    <div className="min-h-screen bg-black px-6 pb-32 pt-32">
      <div className="mx-auto max-w-6xl">
        <p className="text-xs uppercase tracking-[0.25em] text-white/40">
          Curriculum
        </p>
        <h1 className="mt-4 text-5xl font-bold tracking-tight text-white md:text-7xl">
          10 weeks. Two tracks.
        </h1>
        <p className="mt-6 max-w-lg text-lg leading-relaxed text-white/60">
          Everything is open. Follow along on your own, join live workshops, or
          apply for the cohort.
        </p>

        <div className="mt-20 grid gap-8 md:grid-cols-2">
          {tracks.map((t) => (
            <Link
              key={t.title}
              href={t.href}
              className="group block rounded-2xl border border-white/[0.08] bg-gradient-to-b from-white/[0.06] to-white/[0.02] p-10 backdrop-blur-sm transition-all duration-500 hover:-translate-y-1 hover:border-white/[0.15] hover:shadow-[0_8px_40px_rgba(255,255,255,0.04)]"
            >
              <span className="text-4xl">{t.emoji}</span>
              <h2 className="mt-6 text-2xl font-bold text-white">{t.title}</h2>
              <p className="mt-3 text-base leading-relaxed text-white/60">{t.desc}</p>
              <div className="mt-6 flex gap-4">
                <span className="rounded-full border border-white/[0.08] px-3 py-1 text-xs text-white/40">{t.weeks}</span>
                <span className="rounded-full border border-white/[0.08] px-3 py-1 text-xs text-white/40">{t.outcome}</span>
              </div>
              <span className="mt-8 inline-block text-sm text-[#3B82F6] opacity-0 transition-opacity group-hover:opacity-100">
                View syllabus →
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

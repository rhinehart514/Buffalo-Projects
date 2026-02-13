import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Curriculum — Buffalo Projects",
  description:
    "Two tracks: Builder and Operator. 10 weeks of hands-on learning. Free and open.",
};

const tracks = [
  {
    title: "Builder Track",
    desc: "Ship a product. Get 100 users. Present at Demo Day.",
    href: "/curriculum/builder",
    weeks: "10 weeks",
    outcome: "Live product + Demo Day pitch",
  },
  {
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
      <div className="mx-auto max-w-5xl">
        <p className="text-sm uppercase tracking-wider text-white/40">
          Curriculum
        </p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white md:text-6xl">
          10 weeks. Two tracks.
        </h1>
        <p className="mt-6 max-w-lg text-lg leading-relaxed text-white/60">
          Everything is open. Follow along on your own, join live workshops, or
          apply for the cohort.
        </p>

        <div className="mt-20 grid gap-6 md:grid-cols-2">
          {tracks.map((t) => (
            <Link
              key={t.title}
              href={t.href}
              className="group rounded-xl border border-white/[0.08] bg-white/[0.02] p-8 transition-all duration-300 hover:border-white/[0.15]"
            >
              <h2 className="text-xl font-semibold text-white">{t.title}</h2>
              <p className="mt-3 text-sm leading-relaxed text-white/50">
                {t.desc}
              </p>
              <div className="mt-6 flex gap-4">
                <span className="text-sm text-white/40">{t.weeks}</span>
                <span className="text-sm text-white/40">·</span>
                <span className="text-sm text-white/40">{t.outcome}</span>
              </div>
              <span className="mt-6 inline-block text-sm text-[#3B82F6]">
                View syllabus →
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

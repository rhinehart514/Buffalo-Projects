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
  },
  {
    emoji: "⚡",
    title: "Operator Track",
    desc: "Learn AI-native skills. Build a portfolio project. Showcase it.",
    href: "/curriculum/operator",
  },
];

export default function CurriculumPage() {
  return (
    <div className="min-h-screen bg-black px-6 pb-32 pt-32">
      <div className="mx-auto max-w-4xl">
        <p className="text-xs uppercase tracking-[0.25em] text-[#3B82F6]/60">
          Curriculum
        </p>
        <h1 className="mt-4 text-4xl font-bold text-white md:text-5xl">
          10 weeks. Two tracks.
        </h1>
        <p className="mt-6 max-w-lg text-lg text-white/40">
          Everything is open. Follow along on your own, join live workshops, or
          apply for the cohort.
        </p>

        <div className="mt-20 grid gap-12 md:grid-cols-2">
          {tracks.map((t) => (
            <Link
              key={t.title}
              href={t.href}
              className="group block border border-white/5 p-8 transition-all hover:border-[#3B82F6]/30"
            >
              <span className="text-4xl">{t.emoji}</span>
              <h2 className="mt-6 text-2xl font-bold text-white">
                {t.title}
              </h2>
              <p className="mt-3 text-base text-white/40">{t.desc}</p>
              <span className="mt-6 inline-block text-sm text-[#3B82F6] opacity-0 transition-opacity group-hover:opacity-100">
                View syllabus →
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

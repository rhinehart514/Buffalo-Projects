import type { Metadata } from "next";
import Link from "next/link";

const INFO_SESSION_URL =
  "https://buffalo.zoom.us/j/94299133646?pwd=eAWIRUIc1USYqGLk3b6aEcO1Aq2FAw.1";

export const metadata: Metadata = {
  title: "Builder Track — Buffalo Projects",
  description:
    "5-week Builder Track syllabus. Ship a product, get early users, present at Demo Day.",
};

const weeks = [
  {
    week: 1,
    title: "Orientation + Problem Selection",
    desc: "Distribution-first mindset. Pick a real problem after talking to real people.",
    topics: [
      "Distribution-first thinking",
      "Craft your 60-second pitch",
      "Run fast problem interviews",
      "Choose one focused ICP",
    ],
    deliverable: "Validated problem statement + 60-second pitch video.",
    fresh:
      "Start with 3-5 problem areas and narrow to one based on user conversations.",
    building:
      "Refine your current product narrative around the clearest pain point.",
  },
  {
    week: 2,
    title: "Build Sprint",
    desc: "Ship the smallest useful MVP with AI-native tools.",
    topics: [
      "MVP scoping: smallest thing that works",
      "AI-native stack: Cursor, Replit, v0",
      "Build + deploy in one sprint",
      "Instrument basic analytics",
    ],
    deliverable: "Live MVP with a shareable URL.",
    fresh: "Build one user flow end-to-end and get it live quickly.",
    building:
      "Ship the most requested feature or rebuild a broken core flow with AI tooling.",
  },
  {
    week: 3,
    title: "Distribution + First Users",
    desc: "Pick one channel and get your first real users manually.",
    topics: [
      "Choose one primary distribution channel",
      "Manual outreach and DTDTS",
      "GEO basics",
      "Simple user tracking in a CRM",
    ],
    deliverable: "First 10 real users (not friends/family) using your product.",
    fresh:
      "Meet users where they already are and bring in your first 10 one-by-one.",
    building:
      "Re-activate dormant users, tighten onboarding, and convert warm leads.",
  },
  {
    week: 4,
    title: "Iterate + Growth Systems",
    desc: "Use feedback and data to improve retention and set up repeatable growth.",
    topics: [
      "Feedback loops that actually work",
      "Metrics that matter (activation, retention)",
      "Pivot-or-persevere decisions",
      "Automation for repeatable growth",
    ],
    deliverable: "Updated product + clear growth dashboard and next-step plan.",
    fresh:
      "Prioritize retention signals over vanity metrics and iterate quickly.",
    building:
      "Double down on what is working, cut what is not, and systematize repeatable plays.",
  },
  {
    week: 5,
    title: "Demo Day Prep + Demo Day",
    desc: "Craft the story, rehearse the pitch, and present what you built.",
    topics: [
      "Pitch structure and storytelling",
      "Show traction and learning",
      "Rehearsal with pod feedback",
      "Live product demo",
    ],
    deliverable: "Demo Day presentation and next milestone roadmap.",
    fresh:
      "Lean into your transformation from idea to working product in 5 weeks.",
    building:
      "Lead with traction, user proof, and the strongest next milestone.",
  },
];

export default function BuilderTrackPage() {
  return (
    <div className="min-h-screen px-6 md:px-12 lg:px-20 pb-32 pt-32">
      <div className="max-w-5xl">
        <Link
          href="/curriculum"
          className="text-sm text-white/25 hover:text-blue-400 transition-colors"
        >
          ← Curriculum
        </Link>

        <h1 className="mt-8 text-4xl md:text-6xl font-bold tracking-tight text-white">
          Builder Track
        </h1>
        <p className="mt-4 text-base md:text-lg leading-relaxed text-white/35">
          Ship a product. Get early users. Present in 5 weeks.
        </p>

        <a
          href={INFO_SESSION_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-8 inline-flex items-center gap-2 rounded-full bg-blue-500 px-6 py-3 text-sm font-medium text-white transition-all hover:brightness-110"
        >
          Join an info session
          <span aria-hidden>↗</span>
        </a>

        {/* Dual-path callouts */}
        <div className="mt-12 grid gap-4 md:grid-cols-2">
          <div className="border-l-2 border-white/[0.06] pl-4">
            <p className="text-sm text-white/25">
              🌱 Starting fresh? Have an idea, exploring, haven&apos;t built yet
              — each week has guidance for you.
            </p>
          </div>
          <div className="border-l-2 border-white/[0.06] pl-4">
            <p className="text-sm text-white/25">
              🚀 Already building? Have a product, have users (or close) — each
              week has guidance for you too.
            </p>
          </div>
        </div>

        <div className="mt-16 md:mt-20 space-y-0">
          {weeks.map((w, i) => (
            <div
              key={w.week}
              className={`py-8 md:py-10 ${
                i < weeks.length - 1 ? "border-b border-white/[0.06]" : ""
              }`}
            >
              <div className="flex items-baseline gap-6 md:gap-10">
                <span className="font-mono text-xs text-white/15 shrink-0 w-16">
                  Week {w.week}
                </span>
                <div className="flex-1 max-w-2xl">
                  <h2 className="text-xl md:text-2xl font-semibold text-white">
                    {w.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-white/35">
                    {w.desc}
                  </p>
                  <ul className="mt-5 space-y-2">
                    {w.topics.map((t) => (
                      <li
                        key={t}
                        className="flex items-start gap-3 text-sm text-white/35"
                      >
                        <span className="mt-1.5 block h-1 w-1 shrink-0 rounded-full bg-white/15" />
                        {t}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-5 grid gap-4 md:grid-cols-2">
                    <div className="border-l border-white/[0.06] pl-4">
                      <p className="text-xs text-white/15">Starting fresh?</p>
                      <p className="mt-1 text-sm text-white/25">{w.fresh}</p>
                    </div>
                    <div className="border-l border-white/[0.06] pl-4">
                      <p className="text-xs text-white/15">Already building?</p>
                      <p className="mt-1 text-sm text-white/25">{w.building}</p>
                    </div>
                  </div>

                  <p className="mt-5 text-sm text-white/25">
                    <span className="text-blue-400">Deliverable:</span>{" "}
                    {w.deliverable}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";

const INFO_SESSION_URL =
  "https://buffalo.zoom.us/j/94299133646?pwd=eAWIRUIc1USYqGLk3b6aEcO1Aq2FAw.1";

export const metadata: Metadata = {
  title: "Operator Track — Buffalo Projects",
  description:
    "5-week Operator Track syllabus. Learn AI-native skills, build a portfolio project, and showcase it.",
};

const weeks = [
  {
    week: 1,
    title: "Orientation + AI Toolkit",
    desc: "Understand what AI-native work means now and set up your personal stack.",
    topics: [
      "AI-native workflows in 2026",
      "Career positioning for operators",
      "Tool stack setup",
      "Pick your portfolio direction",
    ],
    deliverable:
      "Personal AI toolkit audit + scoped portfolio project direction.",
  },
  {
    week: 2,
    title: "Vibe Coding + Agent Workflows",
    desc: "Build your first real tool and automate one meaningful workflow.",
    topics: [
      "Cursor / Replit / Lovable",
      "Prompt-to-product workflow",
      "Agent-assisted task automation",
      "Deploy and share",
    ],
    deliverable: "Working AI-built tool + one automation that saves real time.",
  },
  {
    week: 3,
    title: "Automation + GEO + Analysis",
    desc: "Connect tools, improve visibility, and use AI for strategic analysis.",
    topics: [
      "n8n, Zapier, and Make",
      "API-based no-code automation",
      "GEO fundamentals",
      "AI-powered research and synthesis",
    ],
    deliverable:
      "Multi-step workflow + GEO optimization brief for your project.",
  },
  {
    week: 4,
    title: "Portfolio Build Sprint",
    desc: "Execute your capstone sprint and get your portfolio project production-ready.",
    topics: [
      "Focused build sprint",
      "Pod standups and unblock loops",
      "Debugging with AI copilots",
      "Polish and publish",
    ],
    deliverable: "Deployed, functional portfolio project.",
  },
  {
    week: 5,
    title: "Storytelling + Portfolio Showcase",
    desc: "Turn your work into a narrative and present it clearly.",
    topics: [
      "Demo storytelling",
      "Video walkthrough + written case study",
      "Presentation rehearsal",
      "Live showcase + feedback",
    ],
    deliverable: "Portfolio showcase presentation + case study package.",
  },
];

export default function OperatorTrackPage() {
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
          Operator Track
        </h1>
        <p className="mt-4 text-base md:text-lg leading-relaxed text-white/35">
          Learn AI-native skills. Build a portfolio project. Showcase in 5
          weeks.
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

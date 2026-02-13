import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Operator Track — Buffalo Projects",
  description:
    "10-week Operator Track syllabus. Learn AI-native skills, build a portfolio project, showcase it.",
};

const weeks = [
  {
    week: 1,
    title: "Orientation",
    desc: "What 'AI-native' actually means in 2026. The career landscape is shifting — here's how to navigate it.",
    topics: [
      "What 'AI-native' means in 2026",
      "The new career landscape",
      "Tools overview — what's possible now",
      "Set up your workspace and accounts",
    ],
    deliverable:
      "Personal AI toolkit audit — what you use today vs. what's available.",
  },
  {
    week: 2,
    title: "Vibe Coding",
    desc: "You don't need to be an engineer to build software. Use AI to build your first tool this week.",
    topics: [
      "Cursor — AI-assisted coding",
      "Replit Agent — describe and deploy",
      "Lovable — design-to-code",
      "Build your first functional tool",
    ],
    deliverable: "A working tool you built with AI (deployed, shareable link).",
  },
  {
    week: 3,
    title: "AI Agents",
    desc: "Build autonomous workflows that do work for you while you sleep.",
    topics: [
      "OpenClaw — personal AI agents",
      "Custom GPTs and assistants",
      "Autonomous workflows",
      "When to use agents vs. manual processes",
    ],
    deliverable:
      "One working AI agent that automates a real task in your life/work.",
  },
  {
    week: 4,
    title: "Workflow Automation",
    desc: "Connect everything. Automate the boring stuff. Become the person who makes systems work.",
    topics: [
      "n8n — open-source automation",
      "Zapier and Make",
      "Connect APIs without code",
      "Design automation workflows",
    ],
    deliverable: "A multi-step automation workflow connecting 3+ tools.",
  },
  {
    week: 5,
    title: "GEO (Generative Engine Optimization)",
    desc: "SEO is evolving. Learn how to make brands and products visible to AI-powered search.",
    topics: [
      "What is GEO and why it matters",
      "Brand SEO for AI engines",
      "Structured data and entity optimization",
      "Measuring AI search visibility",
    ],
    deliverable: "GEO audit and optimization plan for a real brand or project.",
  },
  {
    week: 6,
    title: "Data & Analysis",
    desc: "Use AI to do research, analysis, and strategic thinking at 10x speed.",
    topics: [
      "AI for research and synthesis",
      "Competitive analysis with AI",
      "Market sizing and opportunity mapping",
      "Building dashboards and reports",
    ],
    deliverable:
      "Complete competitive analysis or market report using AI tools.",
  },
  {
    week: 7,
    title: "Portfolio Project",
    desc: "Pick your capstone. Scope it. Start building the thing you'll showcase at the end.",
    topics: [
      "Capstone project selection",
      "Scoping for a 3-week sprint",
      "Project planning with AI",
      "Start building",
    ],
    deliverable:
      "Project brief: what you're building, who it's for, and your 3-week plan.",
  },
  {
    week: 8,
    title: "Build Sprint",
    desc: "Heads down. Ship the portfolio project. Use everything you've learned.",
    topics: [
      "Full build sprint",
      "Daily standups with your pod",
      "Debugging and problem-solving with AI",
      "Polish and deploy",
    ],
    deliverable: "Working portfolio project — deployed and functional.",
  },
  {
    week: 9,
    title: "Presentation Prep",
    desc: "Turn your project into a story. Record, write, rehearse.",
    topics: [
      "Storytelling for your work",
      "Demo video recording",
      "Written case study / write-up",
      "Rehearsal with pod feedback",
    ],
    deliverable: "Demo video + written case study of your project.",
  },
  {
    week: 10,
    title: "Portfolio Showcase",
    desc: "Present your work. Show what you've learned. Take the next step.",
    topics: [
      "Live portfolio presentation",
      "Q&A and feedback",
      "Building your professional narrative",
      "What comes next — jobs, freelance, or building more",
    ],
    deliverable: "Portfolio Showcase presentation. Own it.",
  },
];

export default function OperatorTrackPage() {
  return (
    <div className="min-h-screen bg-black px-6 pb-32 pt-32">
      <div className="mx-auto max-w-4xl">
        <Link
          href="/curriculum"
          className="text-sm text-white/40 transition-colors hover:text-[#3B82F6]"
        >
          ← Curriculum
        </Link>

        <h1 className="mt-8 text-5xl font-bold tracking-tight text-white md:text-7xl">
          ⚡ Operator Track
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-white/60">
          Learn AI-native skills. Build a portfolio project. Showcase it.
        </p>

        <div className="mt-20 space-y-12">
          {weeks.map((w) => (
            <div
              key={w.week}
              className="rounded-2xl border border-white/[0.08] bg-gradient-to-b from-white/[0.06] to-white/[0.02] p-8 backdrop-blur-sm transition-all duration-500 hover:border-white/[0.15] hover:shadow-[0_8px_40px_rgba(255,255,255,0.04)] md:p-10"
            >
              <p className="text-xs uppercase tracking-[0.25em] text-[#3B82F6]">
                Week {w.week}
              </p>
              <h2 className="mt-2 text-2xl font-bold text-white">{w.title}</h2>
              <p className="mt-3 text-base leading-relaxed text-white/60">{w.desc}</p>
              <ul className="mt-6 space-y-2">
                {w.topics.map((t) => (
                  <li
                    key={t}
                    className="flex items-start gap-3 text-sm text-white/60"
                  >
                    <span className="mt-1.5 block h-1 w-1 shrink-0 rounded-full bg-white/20" />
                    {t}
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-sm text-white/40">
                <span className="text-[#3B82F6]">Deliverable:</span>{" "}
                {w.deliverable}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Operator Track — Buffalo Projects",
  description:
    "Operator Track — 5 weeks. Build workflow skills, ship a portfolio project, showcase it.",
};

const weeks = [
  {
    week: 1,
    title: "Orientation + Operator Toolkit",
    desc: "Understand modern operator workflows and set up your personal stack.",
    topics: [
      "Operator workflows in 2026",
      "Career positioning for operators",
      "Tool stack setup",
      "Pick your portfolio direction",
    ],
    deliverable: "Personal toolkit audit + scoped portfolio project direction.",
    fresh:
      "Start by auditing your current workflow — what's manual that shouldn't be?",
    building:
      "Scope your existing project into a 5-week timeline with clear milestones.",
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
    deliverable: "Working tool + one automation that saves real time.",
    fresh:
      "Use Cursor or Lovable to build a simple tool that solves one pain point.",
    building:
      "Add AI-assisted automation to an existing workflow — measure the time saved.",
  },
  {
    week: 3,
    title: "Automation + GEO + Analysis",
    desc: "Connect tools, improve visibility, and run stronger strategic analysis.",
    topics: [
      "n8n, Zapier, and Make",
      "API-based no-code automation",
      "GEO fundamentals",
      "Research and synthesis workflows",
    ],
    deliverable:
      "Multi-step workflow + GEO optimization brief for your project.",
    fresh: "Connect two tools you use daily into one automated pipeline.",
    building: "Layer GEO and multi-step automation onto your existing project.",
  },
  {
    week: 4,
    title: "Portfolio Build Sprint",
    desc: "Execute your capstone sprint and get your portfolio project production-ready.",
    topics: [
      "Focused build sprint",
      "Pod standups and unblock loops",
      "Debugging with copilots",
      "Polish and publish",
    ],
    deliverable: "Deployed, functional portfolio project.",
    fresh:
      "Get your project deployed and live — even if it's rough, shipped beats perfect.",
    building:
      "Polish edge cases, write documentation, prepare your case study.",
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
    fresh: "Craft the story: what problem, what you built, what impact.",
    building:
      "Record a polished walkthrough and write the case study that gets you hired.",
  },
];

export default function OperatorTrackPage() {
  return (
    <div className="min-h-screen px-6 md:px-12 lg:px-20 pb-32 pt-32">
      <div className="max-w-5xl">
        <Link
          href="/curriculum"
          className="text-sm text-white/40 hover:text-blue-400 transition-colors"
        >
          ← Curriculum
        </Link>

        <h1 className="mt-8 text-4xl md:text-6xl font-bold tracking-tight text-white">
          Operator Track
        </h1>
        <p className="mt-4 text-base md:text-lg leading-relaxed text-white/60">
          Learn AI tools, automation, and no-code. Build something real and
          showcase it in 5 weeks.
        </p>

        <Link
          href="/apply"
          className="mt-8 inline-flex items-center gap-2 rounded-full bg-blue-500 px-6 py-3 text-sm font-medium text-white transition-all hover:brightness-110"
        >
          Apply now
          <span aria-hidden>→</span>
        </Link>

        <div className="mt-16 md:mt-20 space-y-0">
          {weeks.map((w, i) => (
            <div
              key={w.week}
              className={`py-8 md:py-10 ${
                i < weeks.length - 1 ? "border-b border-white/[0.06]" : ""
              }`}
            >
              <div className="flex items-baseline gap-6 md:gap-10">
                <span className="font-mono text-xs text-white/50 shrink-0 w-16">
                  Week {w.week}
                </span>
                <div className="flex-1 max-w-2xl">
                  <h2 className="text-xl md:text-2xl font-semibold text-white">
                    {w.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-white/60">
                    {w.desc}
                  </p>
                  <ul className="mt-5 space-y-2">
                    {w.topics.map((t) => (
                      <li
                        key={t}
                        className="flex items-start gap-3 text-sm text-white/50"
                      >
                        <span className="mt-1.5 block h-1 w-1 shrink-0 rounded-full bg-blue-400/30" />
                        {t}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-5 text-sm text-white/40">
                    <span className="text-blue-400">Deliverable:</span>{" "}
                    {w.deliverable}
                  </p>
                  {(w.fresh || w.building) && (
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      {w.fresh && (
                        <div className="rounded-lg border border-white/[0.06] bg-white/[0.01] p-3">
                          <p className="text-[10px] text-white/55 uppercase tracking-wider font-medium mb-1">
                            New to this?
                          </p>
                          <p className="text-xs text-white/55 leading-relaxed">
                            {w.fresh}
                          </p>
                        </div>
                      )}
                      {w.building && (
                        <div className="rounded-lg border border-white/[0.06] bg-white/[0.01] p-3">
                          <p className="text-[10px] text-white/55 uppercase tracking-wider font-medium mb-1">
                            Already operating?
                          </p>
                          <p className="text-xs text-white/55 leading-relaxed">
                            {w.building}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

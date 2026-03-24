"use client";

import { m } from "framer-motion";
import Link from "next/link";
import { useState } from "react";

import { COHORT, COHORT_START_LABEL, COHORT_START_SHORT } from "@/constants/cohort";
import { fadeInUp, staggerContainer, staggerItem } from "@/lib/motion";

type Track = "builder" | "operator";

const BUILDER_WEEKS = [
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
    desc: "Ship the smallest useful MVP with fast, practical tooling.",
    topics: [
      "MVP scoping: smallest thing that works",
      "Fast build stack: Cursor, Replit, v0",
      "Build + deploy in one sprint",
      "Instrument basic analytics",
    ],
    deliverable: "Live MVP with a shareable URL.",
    fresh: "Build one user flow end-to-end and get it live quickly.",
    building:
      "Ship the most requested feature or rebuild a broken core flow with modern tooling.",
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

const OPERATOR_WEEKS = [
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
      "Multi-step workflow automation",
      "API-based integrations",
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

const LAYERS = [
  {
    label: "Weekly Sessions",
    desc: "The whole cohort meets once a week via Zoom. You share what you shipped, what broke, and what you learned.",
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
  },
];

export default function ProgramPage() {
  const [activeTrack, setActiveTrack] = useState<Track>("builder");
  const [expandedWeek, setExpandedWeek] = useState<number>(1);
  const weeks = activeTrack === "builder" ? BUILDER_WEEKS : OPERATOR_WEEKS;

  return (
    <m.div
      className="min-h-screen bg-background text-foreground selection:bg-primary/20"
      variants={fadeInUp}
      initial="initial"
      animate="animate"
    >
      {/* Hero */}
      <section className="px-6 pb-16 pt-32 md:px-12 lg:px-20">
        <p className="mb-4 font-mono text-xs uppercase tracking-[0.3em] text-primary/70">
          {COHORT.name} cohort — starts {COHORT_START_LABEL}
        </p>
        <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight md:text-6xl">
          The program is free.
          <br />
          <span className="text-muted-foreground">
            The momentum isn&apos;t optional.
          </span>
        </h1>
        <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg">
          Five weeks. One project. A cohort of builders pushing you forward.
          Over 5 weeks, you ship milestones and build a living proof page that
          shows what you built — not a certificate.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Link
            href="/apply"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3 text-sm font-medium text-foreground transition-all hover:brightness-110"
          >
            Join the next cohort <span>→</span>
          </Link>
          <Link
            href="/signup"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground/80"
          >
            Or start building solo
          </Link>
        </div>
      </section>

      {/* Program details */}
      <section className="border-t border-border px-6 py-16 md:px-12 lg:px-20">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 max-w-4xl">
          <div className="rounded-lg border border-border bg-card p-5">
            <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider mb-1">
              Starts
            </p>
            <p className="text-lg font-bold text-foreground">{COHORT_START_SHORT}</p>
            <p className="text-[10px] text-muted-foreground">{COHORT.name}</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-5">
            <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider mb-1">
              Cost
            </p>
            <p className="text-lg font-bold text-foreground">Free</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-5">
            <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider mb-1">
              Duration
            </p>
            <p className="text-lg font-bold text-foreground">5 weeks</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-5">
            <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider mb-1">
              Time
            </p>
            <p className="text-lg font-bold text-foreground">3-5 hrs/wk</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-5">
            <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider mb-1">
              Format
            </p>
            <p className="text-lg font-bold text-foreground">Hybrid</p>
            <p className="text-[10px] text-muted-foreground">Zoom + async</p>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-t border-border px-6 py-20 md:px-12 md:py-28 lg:px-20">
        <p className="mb-10 font-mono text-xs uppercase tracking-[0.3em] text-primary/70">
          How it works
        </p>
        <div className="max-w-2xl space-y-0">
          {LAYERS.map((layer, i) => (
            <div
              key={layer.label}
              className={`py-8 ${i < LAYERS.length - 1 ? "border-b border-border" : ""}`}
            >
              <h3 className="text-xl font-semibold text-foreground md:text-2xl">
                {layer.label}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground md:text-base">
                {layer.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Two tracks */}
      <section className="border-t border-border px-6 py-20 md:px-12 md:py-28 lg:px-20">
        <p className="mb-10 font-mono text-xs uppercase tracking-[0.3em] text-primary/70">
          Two tracks
        </p>
        <div className="grid max-w-3xl grid-cols-1 gap-4 md:grid-cols-2">
          <button
            type="button"
            onClick={() => setActiveTrack("builder")}
            className={`group rounded-xl border p-8 text-left transition-all ${
              activeTrack === "builder"
                ? "border-primary/40 bg-primary/[0.08]"
                : "border-border bg-card hover:border-border-hover"
            }`}
          >
            <p className="font-mono text-xs text-primary/70">Builder Track</p>
            <h3 className="mt-2 text-xl font-bold text-foreground">
              Ship a product
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Validate your idea, build in public, pitch at Demo Day.
            </p>
            <span className="mt-3 inline-block text-xs font-mono px-3 py-1 rounded-full bg-primary/10 text-primary">
              Idea → working product
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTrack("operator")}
            className={`group rounded-xl border p-8 text-left transition-all ${
              activeTrack === "operator"
                ? "border-primary/40 bg-primary/[0.08]"
                : "border-border bg-card hover:border-border-hover"
            }`}
          >
            <p className="font-mono text-xs text-primary/70">Operator Track</p>
            <h3 className="mt-2 text-xl font-bold text-foreground">
              Solve a real problem
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Automate a workflow, redesign a process, show the impact.
            </p>
            <span className="mt-3 inline-block text-xs font-mono px-3 py-1 rounded-full bg-primary/10 text-primary">
              Problem → measurable impact
            </span>
          </button>
        </div>
      </section>

      {/* Week-by-week curriculum */}
      <section
        id="curriculum"
        className="scroll-mt-16 border-t border-border px-6 py-20 md:px-12 md:py-28 lg:px-20"
      >
        <div className="flex items-center gap-4 mb-10">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary/70">
            {activeTrack === "builder" ? "Builder" : "Operator"} curriculum
          </p>
          <button
            type="button"
            onClick={() =>
              setActiveTrack((t) => (t === "builder" ? "operator" : "builder"))
            }
            className="text-xs text-muted-foreground hover:text-primary transition-colors"
          >
            Switch to {activeTrack === "builder" ? "operator" : "builder"} →
          </button>
        </div>

        {activeTrack === "builder" && (
          <div className="mb-10 grid gap-4 md:grid-cols-2 max-w-2xl">
            <div className="border-l-2 border-border pl-4">
              <p className="text-sm text-muted-foreground">
                Starting fresh? Have an idea, exploring, haven&apos;t built yet
                — each week has guidance for you.
              </p>
            </div>
            <div className="border-l-2 border-primary/20 pl-4">
              <p className="text-sm text-muted-foreground">
                Already building? Have a product, have users (or close) — each
                week has guidance for you too.
              </p>
            </div>
          </div>
        )}

        <m.div
          className="max-w-3xl space-y-0"
          variants={staggerContainer}
          initial="hidden"
          animate="show"
          key={activeTrack}
        >
          {weeks.map((w, i) => {
            const isOpen = expandedWeek === w.week;
            return (
              <m.div
                key={w.week}
                variants={staggerItem}
                className={`${
                  i < weeks.length - 1 ? "border-b border-border" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => setExpandedWeek(isOpen ? -1 : w.week)}
                  className="w-full flex items-baseline gap-6 md:gap-10 py-6 md:py-8 text-left group"
                  aria-expanded={isOpen}
                >
                  <span className="font-mono text-xs text-muted-foreground shrink-0 w-16">
                    Week {w.week}
                  </span>
                  <div className="flex-1 min-w-0">
                    <h2
                      className={`text-lg md:text-xl font-semibold transition-colors duration-200 ${isOpen ? "text-foreground" : "text-foreground/70 group-hover:text-foreground"}`}
                    >
                      {w.title}
                    </h2>
                    {!isOpen && (
                      <p className="mt-1 text-sm text-muted-foreground truncate">
                        {w.desc}
                      </p>
                    )}
                  </div>
                  <span
                    className={`text-foreground/30 text-sm shrink-0 transition-transform duration-200 ${isOpen ? "rotate-45" : ""}`}
                  >
                    +
                  </span>
                </button>

                <div
                  className={`overflow-hidden transition-all duration-300 ease-out ${
                    isOpen ? "max-h-[800px] opacity-100" : "max-h-0 opacity-0"
                  }`}
                >
                  <div className="pl-[calc(4rem+1.5rem)] md:pl-[calc(4rem+2.5rem)] pb-8 md:pb-10 max-w-2xl">
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {w.desc}
                    </p>
                    <ul className="mt-5 space-y-2">
                      {w.topics.map((t) => (
                        <li
                          key={t}
                          className="flex items-start gap-3 text-sm text-muted-foreground"
                        >
                          <span className="mt-1.5 block h-1 w-1 shrink-0 rounded-full bg-primary/30" />
                          {t}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-5 text-sm text-muted-foreground">
                      <span className="text-primary">Deliverable:</span>{" "}
                      {w.deliverable}
                    </p>
                    {(w.fresh || w.building) && (
                      <div className="mt-4 grid gap-3 md:grid-cols-2">
                        {w.fresh && (
                          <div className="rounded-lg border border-border bg-card p-3">
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium mb-1">
                              {activeTrack === "builder"
                                ? "Starting fresh?"
                                : "New to this?"}
                            </p>
                            <p className="text-xs text-muted-foreground leading-relaxed">
                              {w.fresh}
                            </p>
                          </div>
                        )}
                        {w.building && (
                          <div className="rounded-lg border border-border bg-card p-3">
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium mb-1">
                              {activeTrack === "builder"
                                ? "Already building?"
                                : "Already operating?"}
                            </p>
                            <p className="text-xs text-muted-foreground leading-relaxed">
                              {w.building}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </m.div>
            );
          })}
        </m.div>
      </section>

      {/* Cost + CTA */}
      <section className="border-t border-border bg-card px-6 py-20 md:px-12 md:py-28 lg:px-20">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            Completely free. No catch.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            No tuition. No equity. No hidden fees. Buffalo Projects is free
            because building shouldn&apos;t cost money — it should cost effort.
            You walk away with a proof page — a living record of your
            milestones, your pod, and what you shipped.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href="/apply"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3 text-sm font-medium text-foreground transition-all hover:brightness-110"
            >
              Apply for Spring 2026 <span>→</span>
            </Link>
            <Link
              href="/mentor"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground/80"
            >
              Become a mentor
            </Link>
          </div>
        </div>
      </section>
    </m.div>
  );
}

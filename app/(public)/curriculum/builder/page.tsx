import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Builder Track — Buffalo Projects",
  description:
    "10-week Builder Track syllabus. Ship a product, get 100 users, present at Demo Day.",
};

const weeks = [
  {
    week: 1,
    title: "Orientation",
    desc: "Distribution-first mindset. Why most products fail — not because they're bad, but because nobody finds them.",
    topics: [
      "Distribution-first thinking",
      "Craft your 60-second pitch",
      "Identify your unfair advantages",
      "Set up your AI stack (Cursor, Replit, v0)",
    ],
    deliverable: "60-second pitch video posted to your pod channel.",
    fresh:
      "Start brainstorming 3–5 problem areas you care about. Don't commit yet — explore.",
    building:
      "Sharpen your pitch around your existing product. What's your distribution edge?",
  },
  {
    week: 2,
    title: "Problem Validation",
    desc: "Talk to real humans. Find a problem worth solving before you write a line of code.",
    topics: [
      "The Mom Test — how to ask useful questions",
      "Run 10 user interviews",
      "Problem-solution mapping",
      "Identify your ICP (ideal customer profile)",
    ],
    deliverable: "Summary of 10 user interviews + validated problem statement.",
    fresh:
      "These interviews will help you pick a problem. Talk to people in your target space — listen more than pitch.",
    building:
      "Interview your existing users. What do they actually value? What's missing?",
  },
  {
    week: 3,
    title: "Build Week",
    desc: "Ship an MVP in one week using AI-native tools. It doesn't need to be pretty — it needs to exist.",
    topics: [
      "AI-native stack: Cursor, Replit, v0",
      "MVP scoping — what's the smallest thing that works?",
      "Build in one week",
      "Deploy to production",
    ],
    deliverable: "Live, deployed MVP with a shareable URL.",
    fresh:
      "Build the simplest version of your idea. One feature, one user flow. Ship it.",
    building:
      "Use this week to build the one feature your users keep asking for. Or rebuild a core flow with AI tools.",
  },
  {
    week: 4,
    title: "Distribution Strategy",
    desc: "Pick one channel. Go deep. Most startups fail at distribution, not product.",
    topics: [
      "Lenny's 7 growth strategies",
      "Pick ONE distribution channel",
      "GEO basics (Generative Engine Optimization)",
      "Build your distribution playbook",
    ],
    deliverable:
      "Written distribution strategy with channel, tactics, and timeline.",
    fresh:
      "Pick the channel where your ICP already hangs out. Go where they are, not where you're comfortable.",
    building:
      "Audit what's working and what's not. Double down on your best channel — or try one you've been ignoring.",
  },
  {
    week: 5,
    title: "First Users",
    desc: "Get your first 10 users manually. No ads, no virality — just hustle.",
    topics: [
      "Manual outreach tactics",
      "Go offline — meet people IRL",
      "DTDTS (Do Things That Don't Scale)",
      "Track everything in a simple CRM",
    ],
    deliverable: "10 real users (not friends/family) using your product.",
    fresh:
      "Your first 10 users will teach you more than any research. Get them one by one.",
    building:
      "If you already have users, focus on activating churned ones or converting your waitlist.",
  },
  {
    week: 6,
    title: "Content & Growth",
    desc: "Build in public. Turn your journey into content that compounds.",
    topics: [
      "Content strategy for builders",
      "Build in public playbook",
      "Social proof and testimonials",
      "Organic growth mechanics",
    ],
    deliverable: "Published content piece + social proof asset.",
    fresh:
      'Document your journey from zero. "I\'m building X because Y" — authenticity wins early.',
    building:
      "Turn your user stories into case studies. Show real results, not vanity metrics.",
  },
  {
    week: 7,
    title: "Iterate",
    desc: "Listen to users. Look at data. Decide: pivot or persevere.",
    topics: [
      "User feedback loops",
      "Metrics that matter (not vanity metrics)",
      "Pivot-or-persevere framework",
      "Rapid iteration cycles",
    ],
    deliverable: "Updated product based on user feedback + metrics dashboard.",
    fresh:
      "Be honest about what's working. It's okay to pivot — better now than week 10.",
    building:
      "Set up proper analytics if you haven't. What does your retention curve look like?",
  },
  {
    week: 8,
    title: "Scale",
    desc: "From 10 users to 100. Automate what works. Drop what doesn't.",
    topics: [
      "Automation and systems",
      "From 10 → 100 users",
      "Retention and engagement",
      "When to add a second channel",
    ],
    deliverable: "100 users milestone (or clear path with evidence of growth).",
    fresh:
      "Focus on retention before acquisition. Make your first 10 users love it before chasing 100.",
    building:
      "Systematize your growth. What can you automate? What needs to stay manual?",
  },
  {
    week: 9,
    title: "Demo Day Prep",
    desc: "Craft the story. Rehearse the pitch. Prepare for the stage.",
    topics: [
      "Pitch crafting — structure and story",
      "Storytelling for founders",
      "Rehearsal and feedback rounds",
      "Slide design (or no slides)",
    ],
    deliverable: "Polished 5-minute pitch, rehearsed with pod.",
    fresh:
      'Your story is powerful: "I started with nothing and built this." Lean into the journey.',
    building:
      "Lead with traction. Numbers, users, revenue — let the data tell the story.",
  },
  {
    week: 10,
    title: "Demo Day",
    desc: "Present to investors, scouts, and the ecosystem. Show what you built.",
    topics: [
      "Present to investors and scouts",
      "Live product demo",
      "Q&A practice",
      "What comes next — fundraising, growth, or both",
    ],
    deliverable: "Demo Day presentation. Ship it.",
    fresh:
      "You built something from nothing in 10 weeks. That's the pitch. Own it.",
    building:
      "Show growth trajectory. Where were you week 1 vs. now? What's the next milestone?",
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
          Ship a product. Get 100 users. Present at Demo Day.
        </p>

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

                  {/* Dual-path notes */}
                  <div className="mt-5 grid gap-4 md:grid-cols-2">
                    <div className="border-l border-white/[0.06] pl-4">
                      <p className="text-xs text-white/15">Starting fresh?</p>
                      <p className="mt-1 text-sm text-white/25">{w.fresh}</p>
                    </div>
                    <div className="border-l border-white/[0.06] pl-4">
                      <p className="text-xs text-white/15">Already building?</p>
                      <p className="mt-1 text-sm text-white/25">
                        {w.building}
                      </p>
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

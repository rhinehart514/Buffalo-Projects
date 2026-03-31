import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Cohort Program — Buffalo Projects",
  description:
    "5 weeks. A pod of builders. Weekly milestones, real feedback, and accountability for what you're building.",
};

const WHAT_YOU_GET = [
  {
    title: "Pod of 4-6 builders",
    description:
      "Matched by what you're building. Weekly check-ins, async feedback, shared accountability.",
  },
  {
    title: "5-week structure",
    description:
      "Each week has a focus: ship something, get feedback, iterate. No busywork — just building.",
  },
  {
    title: "Mentorship",
    description:
      "Founders and operators from the Buffalo ecosystem give feedback on your actual work.",
  },
  {
    title: "Demo day",
    description:
      "Present what you built to the community. Your project page is the pitch.",
  },
  {
    title: "Opportunities matched to your work",
    description:
      "Internships, grants, and jobs from local organizations — matched to what you actually built, not what you claim.",
  },
  {
    title: "Your project page builds itself",
    description:
      "Connect GitHub, log work, and your project page auto-updates. Your work is the resume.",
  },
];

export default function ProgramPage() {
  return (
    <div>
      <div className="px-6 md:px-12 lg:px-20 py-16 md:py-24 max-w-3xl space-y-16">
        {/* Hero */}
        <div className="space-y-4">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-primary/70">
            Coming soon
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
            Buffalo Projects Cohort
          </h1>
          <p className="text-lg text-muted-foreground max-w-xl">
            5 weeks. A pod of builders. Weekly milestones, real feedback, and
            accountability for what you&apos;re building.
          </p>
          <p className="text-sm text-muted-foreground/70">
            Not an application. Not a class. A group of people building things
            together, holding each other accountable, and getting seen for real
            work.
          </p>
        </div>

        {/* What you get */}
        <div className="space-y-6">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground">
            What you get
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {WHAT_YOU_GET.map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-border bg-card p-5 space-y-1.5"
              >
                <p className="text-sm font-semibold text-foreground">
                  {item.title}
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* How it works */}
        <div className="space-y-6">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground">
            How it works
          </h2>
          <div className="space-y-3">
            {[
              "Sign up and connect your GitHub.",
              "Get matched into a pod of builders working on similar things.",
              "Each week: ship something, write what you learned, plan what's next.",
              "Get feedback from your pod and mentors.",
              "Week 5: demo what you built. Your project page tells the story.",
            ].map((step, i) => (
              <div key={i} className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-[10px] font-bold text-primary">
                  {i + 1}
                </span>
                <p className="text-sm text-muted-foreground pt-0.5">{step}</p>
              </div>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="rounded-xl border border-primary/20 bg-primary/[0.03] p-8 text-center space-y-4">
          <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground">
            Get notified when the cohort opens
          </h2>
          <p className="text-sm text-muted-foreground">
            Sign up now and you&apos;ll be first to know. Your dashboard starts
            building itself immediately.
          </p>
          <div className="flex items-center justify-center gap-3">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-8 py-3 text-sm font-medium text-foreground transition-all hover:brightness-110 no-underline"
            >
              Sign up free
              <span className="text-foreground/70">&rarr;</span>
            </Link>
            <Link
              href="/dashboard"
              className="text-sm text-muted-foreground hover:text-foreground transition-colors no-underline"
            >
              Already signed up?
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

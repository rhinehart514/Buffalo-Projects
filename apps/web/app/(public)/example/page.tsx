import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { Button } from "@/components/ui-next";

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "Example proof page — Buffalo Projects";
const DESCRIPTION =
  "What a Buffalo Projects proof page looks like. Maya Chen, a sample student profile — identity, projects, vouches, milestones, evidence. Free, agent-readable.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/example`,
    siteName: "Buffalo Projects",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
  alternates: { canonical: `${SITE_URL}/example` },
  robots: { index: true, follow: true },
};

const builder = {
  name: "Maya Chen",
  handle: "example",
  oneLiner:
    "Student organizer turning practical AI learning into visible campus momentum.",
  school: "State University",
  pronouns: "she/her",
  targetRoles: [
    "Community programs",
    "AI operations",
    "Student leadership",
  ] as const,
  metric: { value: "37", label: "students attended" },
};

const projects = [
  {
    title: "AI Study Night",
    summary:
      "A campus event where students learned how to use AI tools for research, writing, and project work through live examples, resource cards, and peer practice.",
    stage: "Launching",
    role: "Organizer",
    stack: ["Notion", "Slides", "Discord"],
    href: "/example/community",
    metric: "37 students attended",
    coverImage:
      "https://images.unsplash.com/photo-1517048676732-d65bc937f952?auto=format&fit=crop&w=1400&q=80",
  },
];

const milestones = [
  {
    date: "May 9, 2026",
    shipped: "Hosted AI Study Night with 37 students.",
    learned:
      "Live practice with a single prompt template beat slide content. Students stayed 90 minutes past the end.",
    next: "Run a faculty cohort version. Open-source the prompt deck.",
  },
  {
    date: "May 1, 2026",
    shipped: "Created flyer and resource deck for campus outreach.",
    learned:
      "Three channels (class chats, two clubs, dept newsletter) outperformed any single posting.",
    next: "Cut the flyer copy by 40%. Lead with the takeaway.",
  },
  {
    date: "Apr 24, 2026",
    shipped: "Scoped the session around practical AI workflows.",
    learned:
      "Research + writing + project planning are the three pain points students name unprompted.",
    next: "Build a per-major prompt library.",
  },
];

const vouches = [
  {
    text: "Maya made the session feel practical. People left with prompts and workflows they could use the next day.",
    contribution:
      "Planned the event, led the workshop, and handled the follow-up resources.",
    outcome:
      "37 students attended and the club asked to repeat the format.",
    relationship: "Event partner",
    authorName: "Riley Park",
    authorRole: "Student org officer",
  },
];

export default function ExamplePage() {
  const profileUrl = `${SITE_URL}/example`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      name: builder.name,
      description: builder.oneLiner,
      url: profileUrl,
    },
  };

  return (
    <div className="bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Example banner — honesty about what this is */}
      <div className="border-b border-glass-border bg-foreground/[0.03]">
        <div className="mx-auto flex max-w-[1000px] flex-wrap items-center justify-between gap-3 px-5 py-3 text-[12.5px] text-foreground-secondary md:px-8">
          <span>
            <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.18em] text-foreground-tertiary">
              Example
            </span>
            <span className="ml-3">
              This is what a Buffalo Projects proof page looks like.
            </span>
          </span>
          <Link
            href="/signup"
            className="font-medium text-foreground underline underline-offset-4 hover:text-foreground/80"
          >
            Make yours →
          </Link>
        </div>
      </div>

      <div className="relative mx-auto max-w-[1000px] space-y-12 px-5 py-16 md:px-8 md:py-20">
        {/* Featured proof — strongest project up top */}
        <section>
          <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Strongest proof
          </p>
          <div className="mt-5 overflow-hidden rounded-2xl border border-glass-border bg-background">
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-glass-fill">
              <Image
                src={projects[0]!.coverImage}
                alt={projects[0]!.title}
                fill
                sizes="(min-width: 768px) 1000px, 100vw"
                className="object-cover"
                priority
              />
            </div>
            <div className="px-6 py-5 md:px-8 md:py-6">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 className="text-[22px] font-semibold leading-[1.15] tracking-[-0.005em] text-foreground md:text-[26px]">
                  {projects[0]!.title}
                </h2>
                <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-foreground-tertiary">
                  {projects[0]!.stage} · {projects[0]!.role}
                </span>
              </div>
              <p className="mt-3 max-w-[68ch] text-[14.5px] leading-[1.6] text-foreground-secondary">
                {projects[0]!.summary}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <span className="rounded-md border border-glass-border bg-glass-fill px-2.5 py-1 text-[12px] text-foreground-secondary">
                  {projects[0]!.metric}
                </span>
                {projects[0]!.stack.map((s) => (
                  <span
                    key={s}
                    className="font-mono text-[11px] text-foreground-tertiary"
                  >
                    {s}
                  </span>
                ))}
                <Link
                  href={projects[0]!.href}
                  className="ml-auto text-[13px] font-medium text-foreground underline underline-offset-4 hover:text-foreground/80"
                >
                  Open project →
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Identity — name, oneliner, action bar */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
                Profile · @{builder.handle}
              </p>
              <h1 className="mt-3 text-[40px] font-semibold leading-[1.03] tracking-[-0.025em] text-foreground md:text-[56px]">
                {builder.name}
              </h1>
              <p className="mt-3 max-w-[58ch] text-[15.5px] leading-[1.55] text-foreground-secondary md:text-[17px]">
                {builder.oneLiner}
              </p>
              <p className="mt-4 text-[12.5px] text-foreground-tertiary">
                {builder.school} · {builder.targetRoles.join(" · ")}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild size="md">
                <a
                  href="mailto:maya@example.com?subject=Saw%20your%20Buffalo%20Projects%20profile"
                  className="!gap-2"
                >
                  Contact Maya
                </a>
              </Button>
              <Button asChild size="md" variant="secondary">
                <Link href="/signup">Make yours</Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Proof summary — quick read */}
        <section className="rounded-2xl border border-glass-border bg-foreground/[0.02] p-5 md:p-7">
          <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            What this profile proves
          </p>
          <ul className="mt-4 grid gap-2.5 text-[14.5px] leading-[1.55] text-foreground/85 md:grid-cols-3">
            <li>Organized a practical AI workshop around a current student need.</li>
            <li>Brought 37 students into a hands-on session and published follow-up resources.</li>
            <li>Turned participant questions into a repeatable event format.</li>
          </ul>
        </section>

        {/* Milestones — the timeline */}
        <section>
          <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Milestones
          </p>
          <h2 className="mt-3 text-[22px] font-semibold leading-[1.15] tracking-[-0.005em] text-foreground md:text-[26px]">
            What she shipped, week by week.
          </h2>
          <ol className="mt-6 space-y-px overflow-hidden rounded-2xl border border-glass-border bg-glass-border">
            {milestones.map((m) => (
              <li key={m.date} className="bg-background p-5 md:p-6">
                <p className="font-mono text-[11px] text-foreground-tertiary">
                  {m.date}
                </p>
                <p className="mt-2 text-[15.5px] font-medium leading-[1.45] text-foreground">
                  {m.shipped}
                </p>
                <div className="mt-3 grid gap-3 text-[13px] leading-[1.6] text-foreground-secondary md:grid-cols-2">
                  <p>
                    <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-foreground-tertiary">
                      Learned
                    </span>
                    {m.learned}
                  </p>
                  <p>
                    <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-foreground-tertiary">
                      Next
                    </span>
                    {m.next}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Vouches */}
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
                Witnessed work
              </p>
              <h2 className="mt-3 text-[22px] font-semibold leading-[1.15] tracking-[-0.005em] text-foreground md:text-[26px]">
                People who saw the work happen.
              </h2>
            </div>
            <span className="rounded-full border border-glass-border bg-background px-3 py-1 text-[12px] text-foreground-secondary">
              {vouches.length} vouch
            </span>
          </div>

          <div className="mt-6 space-y-3">
            {vouches.map((v) => (
              <div
                key={v.authorName}
                className="rounded-shell border border-glass-border bg-background px-5 py-5"
              >
                <p className="text-[15px] leading-7 text-foreground">
                  &ldquo;{v.text}&rdquo;
                </p>
                <div className="mt-5 grid gap-3 text-[12px] text-foreground-secondary sm:grid-cols-3">
                  <p>
                    <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground-tertiary">
                      Contribution
                    </span>
                    {v.contribution}
                  </p>
                  <p>
                    <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground-tertiary">
                      Outcome
                    </span>
                    {v.outcome}
                  </p>
                  <p>
                    <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground-tertiary">
                      Relationship
                    </span>
                    {v.relationship}
                  </p>
                </div>
                <p className="mt-4 text-[12px] font-medium text-foreground">
                  {v.authorName}
                  <span className="font-normal text-foreground-secondary">
                    {" "}
                    / {v.authorRole}
                  </span>
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Outcome metric */}
        <section className="rounded-2xl border border-glass-border bg-background p-6 md:p-8">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-foreground-secondary">
            Impact
          </p>
          <p className="mt-3 text-[40px] font-semibold leading-[1] tracking-[-0.02em] text-foreground md:text-[56px]">
            {builder.metric.value}
          </p>
          <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.18em] text-foreground-secondary">
            {builder.metric.label}
          </p>
        </section>

        {/* For agents — same affordance as real /b/[handle] */}
        <section className="rounded-2xl border border-glass-border bg-foreground/[0.03] p-6 md:p-8">
          <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            For AI hiring agents
          </p>
          <h2 className="mt-3 text-[20px] font-semibold leading-[1.2] tracking-[-0.005em] text-foreground md:text-[24px]">
            This page has a JSON twin. Every real profile does too.
          </h2>
          <p className="mt-3 max-w-[60ch] text-[14px] leading-[1.6] text-foreground-secondary">
            Real profiles at <code className="font-mono text-foreground">/b/{"{handle}"}</code>{" "}
            expose <code className="font-mono text-foreground">/b/{"{handle}"}/json</code>{" "}
            as a stable structured alternate. The MCP server at{" "}
            <code className="font-mono text-foreground">/api/mcp</code> serves
            the same shape.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button asChild size="sm" variant="secondary">
              <Link href="/agents">Agent integration guide</Link>
            </Button>
            <Button asChild size="sm" variant="ghost">
              <Link href="/developers">API + MCP + CLI</Link>
            </Button>
          </div>
        </section>

        {/* Footer — same footer microcopy as a real proof page */}
        <div className="pt-8 text-center">
          <p className="text-xs text-foreground-secondary/60">
            This is the example shape.{" "}
            <Link
              href="/signup"
              className="font-medium text-foreground-secondary/80 underline-offset-2 hover:text-foreground hover:underline"
            >
              Publish your own →
            </Link>{" "}
            ·{" "}
            <Link
              href="/agents"
              className="text-foreground-secondary/60 hover:text-primary transition-colors"
            >
              Agent-readable
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

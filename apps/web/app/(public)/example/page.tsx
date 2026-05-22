import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardMeta,
  CardTitle,
} from "@/components/ui-next";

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
    outcome: "37 students attended and the club asked to repeat the format.",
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
      <div className="border-b border-border bg-muted/45">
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

      <div className="relative mx-auto flex max-w-[1000px] flex-col gap-12 px-5 py-16 md:px-8 md:py-20">
        {/* Featured proof — strongest project up top */}
        <section>
          <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Strongest proof
          </p>
          <Card padding="none" className="mt-5">
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted/45">
              <Image
                src={projects[0]!.coverImage}
                alt={projects[0]!.title}
                fill
                sizes="(min-width: 768px) 1000px, 100vw"
                className="object-cover"
                priority
              />
            </div>
            <CardContent className="px-6 py-5 md:px-8 md:py-6">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <CardTitle as="h2" className="text-[22px] md:text-[26px]">
                  {projects[0]!.title}
                </CardTitle>
                <CardMeta>
                  {projects[0]!.stage} · {projects[0]!.role}
                </CardMeta>
              </div>
              <CardDescription className="max-w-[68ch] text-[14.5px]">
                {projects[0]!.summary}
              </CardDescription>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Badge variant="secondary" appearance="light">
                  {projects[0]!.metric}
                </Badge>
                {projects[0]!.stack.map((s) => (
                  <Badge key={s} variant="outline" appearance="ghost" size="sm">
                    {s}
                  </Badge>
                ))}
                <Link
                  href={projects[0]!.href}
                  className="ml-auto text-[13px] font-medium text-foreground underline underline-offset-4 hover:text-foreground/80"
                >
                  Open project →
                </Link>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Identity — name, oneliner, action bar */}
        <section className="flex flex-col gap-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
                Profile · @{builder.handle}
              </p>
              <h1 className="mt-3 text-[40px] font-semibold leading-[1.03] tracking-normal text-foreground md:text-[56px]">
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
        <section>
          <Card variant="evidence" padding="lg">
            <CardMeta>What this profile proves</CardMeta>
            <ul className="mt-4 grid gap-2.5 text-[14.5px] leading-[1.55] text-foreground/85 md:grid-cols-3">
              <li>
                Organized a practical AI workshop around a current student need.
              </li>
              <li>
                Brought 37 students into a hands-on session and published
                follow-up resources.
              </li>
              <li>
                Turned participant questions into a repeatable event format.
              </li>
            </ul>
          </Card>
        </section>

        {/* Milestones — the timeline */}
        <section>
          <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
            Milestones
          </p>
          <h2 className="mt-3 text-[22px] font-semibold leading-[1.15] tracking-normal text-foreground md:text-[26px]">
            What she shipped, week by week.
          </h2>
          <Card padding="none" className="mt-6">
            <ol className="divide-y divide-border">
              {milestones.map((m) => (
                <li key={m.date} className="p-5 md:p-6">
                  <CardMeta>{m.date}</CardMeta>
                  <CardTitle as="h3" className="mt-2 text-[15.5px]">
                    {m.shipped}
                  </CardTitle>
                  <div className="mt-3 grid gap-3 text-[13px] leading-[1.6] text-foreground-secondary md:grid-cols-2">
                    <div>
                      <CardMeta className="mb-1">Learned</CardMeta>
                      <p>{m.learned}</p>
                    </div>
                    <div>
                      <CardMeta className="mb-1">Next</CardMeta>
                      <p>{m.next}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </section>

        {/* Vouches */}
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.22em] text-foreground-tertiary">
                Witnessed work
              </p>
              <h2 className="mt-3 text-[22px] font-semibold leading-[1.15] tracking-normal text-foreground md:text-[26px]">
                People who saw the work happen.
              </h2>
            </div>
            <Badge variant="secondary" appearance="light">
              {vouches.length} vouch
            </Badge>
          </div>

          <div className="mt-6 flex flex-col gap-3">
            {vouches.map((v) => (
              <Card key={v.authorName} radius="xl" padding="md">
                <CardDescription className="text-[15px] leading-7 text-foreground">
                  &ldquo;{v.text}&rdquo;
                </CardDescription>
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
                <CardMeta className="mt-4 normal-case tracking-normal text-foreground">
                  {v.authorName}
                  <span className="font-normal text-foreground-secondary">
                    {" "}
                    / {v.authorRole}
                  </span>
                </CardMeta>
              </Card>
            ))}
          </div>
        </section>

        {/* Outcome metric */}
        <section>
          <Card padding="lg">
            <CardMeta>Impact</CardMeta>
            <p className="mt-3 text-[40px] font-semibold leading-[1] tracking-normal text-foreground md:text-[56px]">
              {builder.metric.value}
            </p>
            <CardMeta className="mt-2">{builder.metric.label}</CardMeta>
          </Card>
        </section>

        {/* For agents — same affordance as real /b/[handle] */}
        <section>
          <Card variant="evidence" padding="lg">
            <CardHeader>
              <CardMeta>For AI hiring agents</CardMeta>
              <CardTitle as="h2" className="text-[20px] md:text-[24px]">
                This page has a JSON twin. Every real profile does too.
              </CardTitle>
            </CardHeader>
            <CardDescription className="max-w-[60ch]">
              Real profiles at{" "}
              <code className="font-mono text-foreground">/b/{"{handle}"}</code>{" "}
              expose{" "}
              <code className="font-mono text-foreground">
                /b/{"{handle}"}/json
              </code>{" "}
              as a stable structured alternate. The MCP server at{" "}
              <code className="font-mono text-foreground">/api/mcp</code> serves
              the same shape.
            </CardDescription>
            <CardFooter className="gap-3">
              <Button asChild size="sm" variant="secondary">
                <Link href="/agents">Agent integration guide</Link>
              </Button>
              <Button asChild size="sm" variant="ghost">
                <Link href="/developers">API + MCP + CLI</Link>
              </Button>
            </CardFooter>
          </Card>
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
              className="text-foreground-secondary/60 transition-colors hover:text-foreground"
            >
              Agent-readable
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

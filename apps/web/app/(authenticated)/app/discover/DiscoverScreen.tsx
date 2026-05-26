"use client";

import Link from "next/link";

import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardMeta,
  CardTitle,
  PageHeader,
  PageShell,
} from "@/components/ui-next";

/**
 * Builder-side Discover.
 *
 * Auth-only counterpart to the public /discover surface. Keeps the launch
 * focused on proof pages, community browse, and developer/agent docs.
 */
export function DiscoverScreen() {
  return (
    <PageShell contentClassName="max-w-[1120px] pb-24">
      <PageHeader
        eyebrow="Buffalo Projects"
        title="Discover"
        description="Community, vouches, and agent-readable proof — anchored to Buffalo."
      />

      <Card
        variant="default"
        padding="lg"
        radius="lg"
        className="mt-12 grid gap-6 md:grid-cols-[1fr_auto] md:items-center"
      >
        <div className="max-w-[62ch]">
          <CardMeta>Public-now focus</CardMeta>
          <CardTitle className="mt-4 text-[22px] md:text-[26px]">
            Make the work findable first.
          </CardTitle>
          <CardDescription className="mt-3 text-[14px] leading-6">
            This launch is about proof pages, vouches, and builder discovery.
            Programs are paused until that workflow is ready to stand on its
            own.
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm">
            <Link href="/app">Open my work</Link>
          </Button>
          <Button asChild size="sm" variant="secondary">
            <Link href="/discover">Open public Discover</Link>
          </Button>
        </div>
      </Card>

      {/* COMMUNITY BROWSE */}
      <section className="mt-10 grid gap-3 md:grid-cols-3">
        {COMMUNITY_TILES.map((tile) => (
          <Link
            key={tile.id}
            href={tile.href}
            className="group block no-underline transition-colors hover:no-underline focus-visible:no-underline"
          >
            <Card
              variant="interactive"
              padding="lg"
              radius="lg"
              className="flex h-full flex-col"
            >
              <CardMeta>{tile.eyebrow}</CardMeta>
              <CardTitle className="mt-4 text-[18px]">{tile.title}</CardTitle>
              <CardContent className="mt-2 flex flex-1 gap-0 p-0">
                <CardDescription className="flex-1 text-[13.5px]">
                  {tile.body}
                </CardDescription>
                <span className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground transition-all group-hover:gap-2.5">
                  {tile.cta} →
                </span>
              </CardContent>
            </Card>
          </Link>
        ))}
      </section>

      {/* DEVELOPER POINTER */}
      <Card
        variant="default"
        padding="lg"
        radius="lg"
        className="mt-8 grid gap-6 md:grid-cols-[1fr_auto] md:items-center"
      >
        <div className="max-w-[60ch]">
          <CardMeta>For developers + agents</CardMeta>
          <CardTitle className="mt-4 text-[20px] md:text-[22px]">
            Proof pages are MCP-readable.
          </CardTitle>
          <CardDescription className="mt-3 text-[14px]">
            Each proof page has a JSON twin, project.md export, and MCP shape.
            Hook Buffalo into Claude or Cursor — same schema everywhere.
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="secondary">
            <Link href="/developers">Open developer docs</Link>
          </Button>
          <Button asChild size="sm" variant="ghost">
            <Link href="/agents">Agent guide</Link>
          </Button>
        </div>
      </Card>
    </PageShell>
  );
}

const COMMUNITY_TILES = [
  {
    id: "buffalo",
    eyebrow: "Place",
    title: "Builders in Buffalo, NY",
    body: "Students at UB, Buff State, Canisius, and the rest — ranked by what they shipped.",
    cta: "Browse Buffalo",
    href: "/in/buffalo",
  },
  {
    id: "mentors",
    eyebrow: "Mentors",
    title: "Find a mentor or recruiter",
    body: "People who vouch for shipped work. Reach out, share your profile, build a relationship.",
    cta: "How vouches work",
    href: "/mentors",
  },
  {
    id: "orgs",
    eyebrow: "Orgs",
    title: "See who's looking",
    body: "Orgs and recruiters searching for builders by what they shipped. Make sure they can find you.",
    cta: "Open Discover",
    href: "/discover",
  },
];

import type { Metadata } from "next";
import Link from "next/link";

import { ProductInfoPage } from "../_components/ProductInfoPage";

export const metadata: Metadata = {
  title: "Example — Buffalo Projects",
  description:
    "What a shipped Buffalo Projects record looks like end-to-end.",
};

export default function ExamplePage() {
  return (
    <ProductInfoPage
      eyebrow="Example"
      title="Real work, structured for the people and agents that go looking."
      body="Use this as the standard: identity, projects with evidence, outcomes that moved, vouches from people who saw the work happen, and one sendable link."
      primaryCta={{
        href: "/example/community",
        label: "Open community example",
      }}
      secondaryCta={{
        href: "/join",
        label: "Show your work",
      }}
      variant="example"
      blocks={[
        {
          label: "Identity",
          title: "What you build, in your voice",
          body: "Anyone — or any agent — opening it can tell who you are, what you ship, and why it&rsquo;s worth a closer look.",
        },
        {
          label: "Work",
          title: "Projects with proof",
          body: "Each project carries artifacts, milestones, stack, stage, outcomes, and the evidence behind the claims.",
        },
        {
          label: "Send",
          title: "One link, every door",
          body: "Send the same record to recruiters, accelerators, grant committees, mentors, collaborators, or whoever comes looking next.",
        },
      ]}
    >
      <section className="mt-14 rounded-card border border-glass-border bg-glass-fill p-5 backdrop-blur-surface">
        <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-foreground-secondary">
              Where it lives
            </p>
            <p className="mt-2 text-sm leading-6 text-foreground-secondary">
              The canonical route is /b/[handle]. A project deep-link is
              /b/[handle]/[project]. The same data is exposed to agents via
              the Buffalo Projects MCP.
            </p>
          </div>
          <Link
            href="/how-it-works"
            className="inline-flex h-10 items-center rounded-button px-5 text-[13px] font-medium text-foreground-secondary transition-colors hover:bg-glass-fill-elevated hover:text-foreground"
          >
            See the system
          </Link>
        </div>
      </section>
    </ProductInfoPage>
  );
}

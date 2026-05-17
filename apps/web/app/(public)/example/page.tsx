import type { Metadata } from "next";
import Link from "next/link";

import { ProductInfoPage } from "../_components/ProductInfoPage";

export const metadata: Metadata = {
  title: "Example Profile - Buffalo Projects",
  description:
    "A complete example of a project-backed Buffalo Projects profile.",
};

export default function ExamplePage() {
  return (
    <ProductInfoPage
      eyebrow="Example"
      title="A project page should make real work inspectable."
      body="Use this as the product model: identity, projects, what-this-shows statements, evidence, milestones, skills, vouches, and a clear next step. The live community example shows the standard outside software."
      primaryCta={{
        href: "/example/community",
        label: "Open community example",
      }}
      secondaryCta={{
        href: "/join",
        label: "Drop a project",
      }}
      variant="example"
      blocks={[
        {
          label: "Identity",
          title: "Project-backed profile",
          body: "A reviewer can quickly understand who the builder is, what they are making, and why it is worth opening.",
        },
        {
          label: "Work",
          title: "Project page",
          body: "Each project gets a focused page with artifacts, milestones, skills, outcomes, and evidence behind the claims.",
        },
        {
          label: "Use",
          title: "Sendable link",
          body: "The profile is the link a builder can send with internships, grants, collaborators, reviewers, and people who can validate the work.",
        },
      ]}
    >
      <section className="mt-14 rounded-card border border-glass-border bg-glass-fill p-5 backdrop-blur-surface">
        <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-foreground-secondary">
              Profile anatomy
            </p>
            <p className="mt-2 text-sm leading-6 text-foreground-secondary">
              The canonical route is /b/[handle] for the profile and
              /b/[handle]/[projectSlug] for a project page view. Example routes
              can show the same standard before live builders are public.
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

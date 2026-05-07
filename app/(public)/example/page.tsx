import type { Metadata } from "next";
import Link from "next/link";

import { ProductInfoPage } from "../_components/ProductInfoPage";

export const metadata: Metadata = {
  title: "Example Page - Buffalo Projects",
  description:
    "A complete example of how student builders get seen on Buffalo Projects.",
};

export default function ExamplePage() {
  return (
    <ProductInfoPage
      eyebrow="Example"
      title="A page should make the work easier to see."
      body="Use this as the product model: identity, project, what changed recently, proof behind the work, skills, vouches, and a clear next step."
      primaryCta={{ href: "/b/jacob-rhinehart", label: "Open live example" }}
      secondaryCta={{
        href: "/signup?intent=proof-page&redirect=%2Fapp%2Fprojects%2Fnew",
        label: "Create your page",
      }}
      variant="example"
      blocks={[
        {
          label: "Identity",
          title: "Builder page",
          body: "A reviewer can quickly understand who the builder is, what they are making, and why it is worth opening.",
        },
        {
          label: "Work",
          title: "Project launch page",
          body: "Each project gets a focused page with demos, milestones, GitHub activity, skills, and proof behind the claims.",
        },
        {
          label: "Use",
          title: "Sendable link",
          body: "The page is the link a builder can send with internships, grants, cohorts, accelerators, and collaborator outreach.",
        },
      ]}
    >
      <section className="mt-14 rounded-[20px] border border-[#FFFFFF10] bg-[#FFFFFF06] p-5 backdrop-blur-[56px]">
        <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8B8FA5]">
              Page anatomy
            </p>
            <p className="mt-2 text-sm leading-6 text-[#8B8FA5]">
              The canonical route is /b/[handle] for the builder page and
              /b/[handle]/[projectSlug] for a project launch page.
            </p>
          </div>
          <Link
            href="/how-it-works"
            className="inline-flex h-10 items-center rounded-[12px] px-5 text-[13px] font-medium text-[#8B8FA5] transition-colors hover:bg-[#FFFFFF08] hover:text-[#EAEDF3]"
          >
            See the system
          </Link>
        </div>
      </section>
    </ProductInfoPage>
  );
}

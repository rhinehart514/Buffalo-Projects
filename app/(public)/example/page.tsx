import type { Metadata } from "next";
import Link from "next/link";

import { ProductInfoPage } from "../_components/ProductInfoPage";

export const metadata: Metadata = {
  title: "Example Proof Page - Buffalo Projects",
  description:
    "A complete example of the proof page model for student builders.",
};

export default function ExamplePage() {
  return (
    <ProductInfoPage
      eyebrow="Example"
      title="A proof page should make the work easier to trust."
      body="Use this as the product model: identity, project, what it proves, evidence, timeline, skills, validation, and a clear next step."
      primaryCta={{ href: "/b/jacob-rhinehart", label: "Open live example" }}
      secondaryCta={{ href: "/join", label: "Create your page" }}
      variant="example"
      blocks={[
        {
          label: "Identity",
          title: "Builder proof home",
          body: "A reviewer can quickly understand who the builder is and what proof they have across projects.",
        },
        {
          label: "Artifacts",
          title: "Canonical project proof",
          body: "Each project gets a focused page with artifacts, milestones, GitHub activity, and skills demonstrated.",
        },
        {
          label: "Use",
          title: "Application-ready link",
          body: "The page is the link a builder can send with internships, grants, cohorts, and collaborator outreach.",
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
              The canonical route is /b/[handle] for the builder proof home and
              /b/[handle]/[projectSlug] for project proof.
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

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About • Buffalo Projects",
  description:
    "Learn how Buffalo Projects helps builders publish credible project pages, connect with mentors, and lead cohorts.",
};

export default function AboutPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
      <article className="space-y-6 text-sm leading-7 text-muted-foreground">
        <h1 className="font-display text-4xl text-foreground">
          Build credible public projects from Buffalo to the world.
        </h1>
        <p>
          Buffalo Projects is the wedge for builders to publish artifact-first
          project pages, triage mentor attention, and generate qualified intros.
          We focus on async collaboration and single-founder workflows before
          expanding to cohorts.
        </p>
        <p>
          The platform is optimized for students, professors, and mentors to
          unlock rapid progress: publish in under ten minutes, leave structured
          notes in under five, and triage at-risk teams in under a minute.
        </p>
        <p>
          Want to bring Buffalo Projects to your cohort or organization? Email{" "}
          <a
            href="mailto:hello@buffaloprojects.com"
            className="text-primary hover:underline"
          >
            hello@buffaloprojects.com
          </a>{" "}
          and we&apos;ll set up the playbook.
        </p>
      </article>
    </div>
  );
}

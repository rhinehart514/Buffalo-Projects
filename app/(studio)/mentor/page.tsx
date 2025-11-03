import type { Metadata } from "next";

import MentorPageClient from "./MentorPageClient";

export const metadata: Metadata = {
  title: "Mentor Mode • Buffalo Projects",
  description:
    "Qualified mentors triage Buffalo projects by stage, asks, proof signals, and freshness.",
};

export default function MentorModePage() {
  return <MentorPageClient />;
}


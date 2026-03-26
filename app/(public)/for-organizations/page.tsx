import type { Metadata } from "next";

import { ForOrganizationsScreen } from "./ForOrganizationsScreen";

export const metadata: Metadata = {
  title: "For Organizations — Buffalo Projects",
  description:
    "Connect with builders who actually ship. Post jobs, grants, mentorships, partnerships, and events — matched to builders by verified work, not resumes. Free during early access.",
  openGraph: {
    title: "For Organizations — Buffalo Projects",
    description:
      "Connect with builders who actually ship. Post opportunities and browse verified builder profiles — live projects, GitHub activity, and peer endorsements.",
    url: "https://buffaloprojects.com/for-organizations",
    siteName: "Buffalo Projects",
    type: "website",
  },
};

export default function ForOrganizationsPage() {
  return <ForOrganizationsScreen />;
}

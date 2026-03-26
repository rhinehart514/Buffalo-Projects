import type { Metadata } from "next";

import { ForOrganizationsScreen } from "./ForOrganizationsScreen";

export const metadata: Metadata = {
  title: "For Organizations — Buffalo Projects",
  description:
    "Post opportunities matched to real builders. See project pages with shipped work — not resumes. Free during early access.",
  openGraph: {
    title: "For Organizations — Buffalo Projects",
    description:
      "Post opportunities matched to real builders. See project pages with shipped work — not resumes.",
    url: "https://buffaloprojects.com/for-organizations",
    siteName: "Buffalo Projects",
    type: "website",
  },
};

export default function ForOrganizationsPage() {
  return <ForOrganizationsScreen />;
}

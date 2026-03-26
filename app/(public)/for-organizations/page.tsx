import type { Metadata } from "next";

import { ForOrganizationsScreen } from "./ForOrganizationsScreen";

export const metadata: Metadata = {
  title: "For Organizations — Buffalo Projects",
  description:
    "See what people actually built. Project pages with verified work replace resumes — live projects, GitHub activity, and peer endorsements. Free during early access.",
  openGraph: {
    title: "For Organizations — Buffalo Projects",
    description:
      "See what people actually built. Project pages with verified work replace resumes — live projects, GitHub activity, and peer endorsements.",
    url: "https://buffaloprojects.com/for-organizations",
    siteName: "Buffalo Projects",
    type: "website",
  },
};

export default function ForOrganizationsPage() {
  return <ForOrganizationsScreen />;
}

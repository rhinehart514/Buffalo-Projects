import type { Metadata } from "next";

import { ForOrganizationsScreen } from "./ForOrganizationsScreen";

export const metadata: Metadata = {
  title: "For Organizations — Buffalo Projects",
  description:
    "People in Buffalo are building things. Your organization can help — post opportunities, mentor, or just connect. Free and open.",
  openGraph: {
    title: "For Organizations — Buffalo Projects",
    description:
      "People in Buffalo are building things. Your organization can help — post opportunities, mentor, or just connect.",
    url: "https://buffaloprojects.com/for-organizations",
    siteName: "Buffalo Projects",
    type: "website",
  },
};

export default function ForOrganizationsPage() {
  return <ForOrganizationsScreen />;
}

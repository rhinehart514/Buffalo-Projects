import type { Metadata } from "next";

import { InternshipsScreen } from "./screen";

import { approvedInternshipOffers } from "@/jobs/internshipOffers/published";
import { internshipSections } from "@/services/internshipSections";

export const revalidate = 300;

const SITE_URL = "https://buffaloprojects.com";
const TITLE = "Buffalo internships";
const DESCRIPTION =
  "Internships and first jobs in Buffalo and Western New York, sorted by what you study. No account, no resume, nothing saved.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/internships`,
    siteName: "Buffalo Projects",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
  alternates: { canonical: `${SITE_URL}/internships` },
};

export default async function InternshipsPage() {
  return (
    <InternshipsScreen
      sections={internshipSections()}
      offers={await approvedInternshipOffers()}
    />
  );
}

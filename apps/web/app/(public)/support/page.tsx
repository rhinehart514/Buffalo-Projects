import type { Metadata } from "next";

import { publicPage } from "./publicPage";

import { PublicLegalPage } from "@/components/public/PublicLegalPage";
import { publicPageMetadata } from "@/lib/publicPages";
import { SITE_CONTACT_EMAIL } from "@/lib/siteIdentity";

const DESCRIPTION =
  "How to reach Buffalo Projects about a listing, the API and MCP server, or your account.";

export const metadata: Metadata = publicPageMetadata({
  title: "Support",
  description: DESCRIPTION,
  path: publicPage.path,
});

const SECTIONS = [
  {
    heading: "Email us",
    body: `Write to ${SITE_CONTACT_EMAIL}.`,
  },
  {
    heading: "A listing is wrong or out of date",
    body: "Every job and event links to its original source. If the source changed and we haven't caught up, send the link and what changed.",
  },
  {
    heading: "Remove a listing",
    body: "Employers can ask us to stop showing their job listings. Email from your company domain.",
  },
  {
    heading: "API, MCP server and ChatGPT",
    body: "The public API is free and needs no key. The MCP server at buffaloprojects.com/mcp is free with a Buffalo Projects account: your agent app opens sign-in when it connects. Docs are at buffaloprojects.com/developers. If a tool returns something wrong, send the question you asked and what came back.",
  },
  {
    heading: "Your account",
    body: "You can ask us to delete your account at any time.",
  },
] as const;

export default function SupportPage() {
  return (
    <PublicLegalPage
      title="Support"
      path={publicPage.path}
      description={DESCRIPTION}
      updatedAt="2026-12-10"
      updatedLabel="December 10, 2026"
      sections={SECTIONS}
    />
  );
}

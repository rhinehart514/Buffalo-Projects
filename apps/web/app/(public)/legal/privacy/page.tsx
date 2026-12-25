import type { Metadata } from "next";

import { publicPage } from "./publicPage";

import { AnalyticsPreferences } from "@/components/common/AnalyticsPreferences";
import { PublicLegalPage } from "@/components/public/PublicLegalPage";
import { publicPageMetadata } from "@/lib/publicPages";
import { agentJobPostingOpen } from "@/organizations/agentPosting";

const DESCRIPTION = "Privacy Policy for Buffalo Projects.";

export const metadata: Metadata = publicPageMetadata({
  title: "Privacy Policy",
  description: DESCRIPTION,
  path: publicPage.path,
});

/** Said only once agents may keep jobs current (AGENT_JOB_POSTING_OPEN). */
const AGENT_JOBS = {
  heading: "Agents that keep your jobs current",
  body: "If you let your agent post, change and close an organization’s jobs, we store which agent you turned on and a record of each change it made, including the job as it was before, so the organization’s team can undo it. The team sees the agent’s name. Turning it off stops it at once. Deleting your account removes your switch and takes your agent’s name off that record; the jobs stay with the organization.",
} as const;

const SECTIONS = [
  {
    heading: "What we collect",
    body: "When you register interest in Tuesday nights at /tuesdays, we collect your email address, optional planning answers, and the consent you give us to contact you. Existing account holders may also have a name, GitHub username, and content they previously created. We do not sell your data.",
  },
  {
    heading: "How we use it",
    body: "We use Tuesday night form answers only to plan sessions and send session updates. Map search text may be processed to interpret what you want to find or make. To learn what people look for and cannot find, we keep a typed reading of each Map search, whether you press Enter or just type and pause (its categories plus any of your words that already appear on the site; never your IP address or a cookie), for 30 days. When a search finds nothing, we also keep its words with every number, email address, link, and @handle removed, so we can see what is missing; we never keep the full text of a search that found results. We also add one to a daily count for each search on Jobs, Events, Funding, Organizations and the Map, and for each search an agent makes through our MCP server: what kind of thing was searched, whether it came from the site or an agent, and whether it found nothing, one or two results, or more. When it found two or fewer, the count also says which topics on our own fixed list the search named (such as healthcare jobs or music events). These counts never hold your words, your address, your account or the time of day, so no two searches can be tied together, and we delete them after 30 days. A Global Privacy Control or Do Not Track signal, or declining analytics on this site, turns all of this off. When you follow a listing's apply or source link, we add one to that listing's daily click total; to count each visitor once, our rate limiter briefly keeps a one-way keyed hash of your connection, never the address itself. If you save a search or turn on alerts, we store the search and your alert choices with your account and email you new matches; every alert email has a one-click unsubscribe link. When your agent calls our MCP server, we log the tool's name, whether it worked, how many results came back and how long it took, with one-way keyed hashes of your account and your connection, so we can count the people who use it and come back; we never log what your agent sent or what it was told (the daily search count above notes only a listed topic, never the words), and we keep these lines for up to ten years. When an account is made or gets an agent key, we log that step under the same hash. A read of a public feed, calendar or data API is logged with the hash of the connection only. Existing account data continues to support the account features its owner chose to use.",
  },
  {
    heading: "Optional analytics",
    body: "We count visits ourselves without cookies: each page adds one to a daily total for its section, and a visit's first page adds the name of the site that sent it (such as google.com) and the short label on our own link if it had one (such as share or alerts), never the page or search you came from. To count each visitor once a day, our rate limiter briefly keeps a one-way keyed hash of your connection and that day, never the address itself, so one day's visitors can't be linked to the next. To see whether people come back week to week, your browser keeps one value on this site, the week it was last counted (such as 2026-W51), and once a week tells us only whether you were here last week, earlier, or not before; it holds no identifier and is deleted if you decline. This count is off when you decline analytics or your browser sends a Global Privacy Control or Do Not Track signal. If you allow analytics cookies, Google Analytics measures public page views, visits to a job or event's original source, and successful Tuesday night signup and planning actions. These actions are counts, not revenue, job applications or event attendance. We include only selected campaign labels and remove Map search text, recovery tokens and URL fragments from these events. Analytics stays off when you decline or your browser sends a Global Privacy Control or Do Not Track signal. You can change your choice at the bottom of this page. Event-level data is retained for fourteen months; standard aggregate reports can remain available longer.",
  },
  {
    heading: "What is public",
    body: "Tuesday night interest submissions are not public. Builder accounts and their projects are private. A project is seen only by people its owner sends a link to, and turning the link off takes it back.",
  },
  {
    heading: "Third parties",
    body: "TypeSafe processes ordinary-language Map searches. Google Gemini processes files a person explicitly uploads for extraction. GitHub supports an owner-authorized, one-time profile and repository metadata import. The configured SMTP provider delivers email, and Firebase hosts the site and provides authentication and data storage. We do not send these providers data for advertising.",
  },
  {
    heading: "Unsubscribing and deletion",
    body: "Every Tuesday night email includes a removal link. Removing your interest deletes the email address, optional answers, and consent fields from the interest record while retaining an opaque suppression record. Existing account holders can request account deletion from Settings > Delete account. If a shared Project still uses the account as its storage home, deletion pauses rather than erasing another owner's work.",
  },
  {
    heading: "Contact",
    body: "Questions: hi@buffaloprojects.com",
  },
] as const;

export default function PrivacyPage() {
  return (
    <PublicLegalPage
      title="Privacy Policy"
      path="/legal/privacy"
      description={DESCRIPTION}
      updatedAt="2026-12-25"
      updatedLabel="December 25, 2026"
      sections={
        agentJobPostingOpen()
          ? [...SECTIONS.slice(0, -1), AGENT_JOBS, ...SECTIONS.slice(-1)]
          : SECTIONS
      }
    >
      <AnalyticsPreferences />
    </PublicLegalPage>
  );
}

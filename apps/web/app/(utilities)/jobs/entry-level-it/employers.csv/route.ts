import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { findCredential } from "@/jobs/credentials";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { formatPay } from "@/jobs/listingTrust";
import { getPublicJobs } from "@/jobs/read";
import { toCsv } from "@/lib/csv";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/siteOrigin";
import { getEntryLevelItJobs } from "@/queries/entryLevelItJobs";

/**
 * The page's employer table for job developers, one row per opening so it
 * sorts and filters in a spreadsheet. `?credential=` narrows it like the page.
 */
export async function GET(request: Request) {
  const slug = new URL(request.url).searchParams.get("credential");
  const credential = slug ? findCredential(slug) : null;
  const { employers } = getEntryLevelItJobs(
    getPublicJobs(new Date(), await readJobsSnapshot()),
    FIRST_SEEN_LEDGER.jobs,
    credential,
  );
  const headings = [
    "employer",
    "employer_open_roles",
    "employer_disclosed_pay",
    "title",
    "pay",
    "location",
    "listed_date",
    "listed_basis",
    "credentials",
    "application_url",
    "buffalo_projects_url",
  ];
  const rows = employers.flatMap((employer) =>
    employer.openings.map((opening) => [
      employer.employer,
      employer.openings.length,
      employer.payRanges.map(formatPay).join("; "),
      opening.title,
      opening.pay ? formatPay(opening.pay) : null,
      opening.location,
      opening.listedAt?.date.slice(0, 10),
      opening.listedAt?.basis,
      opening.credentials.map(({ label }) => label).join("; "),
      opening.applicationUrl,
      `${SITE_URL}${opening.detailPath}`,
    ]),
  );
  const filename = `buffalo-entry-level-it-employers${credential ? `-${credential.slug}` : ""}.csv`;
  return new Response(toCsv(headings, rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}

import { getJobRoles } from "../../_lib/roles";

import { ONET_RELEASE } from "@/jobs/occupations";
import { csvCell } from "@/lib/csvCell";
import { PUBLIC_SITE_URL as SITE_URL } from "@/lib/publicPages";
import { payByRole } from "@/queries/jobRoles";
import { todayIso } from "@/time/buffaloDate";

// A day: jobs come from the deploy's snapshot, and an Organization's edit
// clears every job page (organizationProjectionPaths).
export const revalidate = 86400;

// The CC BY 4.0 credit for the O*NET titles and codes in each row.
const OCCUPATION_SOURCE = `${ONET_RELEASE} by USDOL/ETA, CC BY 4.0, modified by Buffalo Projects`;

/**
 * The `/jobs/pay` table, one row per role and pay period, so it sorts and
 * filters in a spreadsheet. Amounts are the employers' own posted figures.
 */
export function GET() {
  const { roles, checkedAt } = getJobRoles();
  const headings = [
    "role",
    "onet_soc_code",
    "soc_code",
    "pay_period",
    "postings_with_pay",
    "employers",
    "lowest_posted",
    "median_posted_low",
    "median_posted_high",
    "highest_posted",
    "as_of",
    "buffalo_projects_url",
    "occupation_source",
  ];
  const asOf = todayIso(new Date(checkedAt));
  const rows = payByRole(roles).map(({ role, pay }) =>
    [
      role.title,
      role.code,
      role.socCode,
      pay.period,
      pay.postings,
      pay.employers,
      pay.low,
      pay.medianLow,
      pay.medianHigh,
      pay.high,
      asOf,
      `${SITE_URL}${role.path}`,
      OCCUPATION_SOURCE,
    ]
      .map(csvCell)
      .join(","),
  );
  return new Response([headings.map(csvCell).join(","), ...rows].join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="buffalo-posted-pay-by-role-${asOf}.csv"`,
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}

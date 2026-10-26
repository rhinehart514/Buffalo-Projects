import {
  successFactorsPostingPage,
  successFactorsTableRow,
} from "../collectors/__tests__/feedFixtures";

/**
 * Source records behind the errors the 2026-10-19 trust audit found
 * (founder/trust/audit-2026-10-19.md), trimmed to the fields that matter.
 * Each was read from the live source on 2026-10-19; the comment names it.
 */

/** Tops SuccessFactors RSS, 1244499700 (audit row 29); also 1244026900, 1244180600, 1244572100. */
export const TOPS_STORE_ASSOCIATE_RSS_ITEM = `<item><title><![CDATA[Apply Now! Store Associate #38 Wrights Corners (Lockport, NY, US, 14094)]]></title><description><![CDATA[<p><strong>Pay Rate Starting at: </strong>$16.00/ hr Rates of pay are determined by previous experience and labor contract seniority. </p><div><div style="padding:10.0px 0.0px;border:1.0px solid transparent"><div style="font-size:16.0px;word-wrap:break-word"><H2 style="font-size:1.0em;margin:0.0px">SUMMARY</H2>
</div><div><p>Tops Markets is accepting applications for current and future part-time openings. A brief description of each department is listed below.  Tops has a history of promoting from within and all full-time positions are posted internally first, so a part-time position could lead to a long career with us if you possess the drive, motivation and desire to help our customers.  <br>
When you complete the application you can list two departments that interest you and/or select “any department” if you are willing to work anywhere in the store.</p>
</div></div></div>]]></description><pubDate>Sun, 18 Oct 2026 7:00:00 GMT</pubDate><link>https://careers.northeastgrocery.com/Tops/job/Lockport-Apply-Now%21-Store-Associate-38-Wrights-Corners-NY-14094/1244499700/?feedId=null&amp;utm_source=J2WRSS</link></item>`;

/** Tops SuccessFactors RSS, 1439202900 (audit row 19). */
export const TOPS_FULL_TIME_TITLE_RSS_ITEM = `<item><title><![CDATA[Full-time Night Operations Mgr Buffalo North Dist. (Amherst, NY, US, 14228)]]></title><description><![CDATA[<p><span style="color:#000000">Pay starts at $22.00. Pay is based on experience. </span></p><div><H2>SUMMARY</H2><p>The mission of all Tops associates is to adhere to the Tops vision of providing a friendly neighborhood store that saves the customer time and money. The Night Operations Manager is a well-rounded individual responsible for knowing all opening and closing procedures.</p></div>]]></description><pubDate>Mon, 12 Oct 2026 0:00:00 GMT</pubDate><link>https://careers.northeastgrocery.com/Tops/job/Amherst-Full-time-Night-Operations-Mgr-Buffalo-North-Dist_-NY-14228/1439202900/?feedId=null</link></item>`;

/** Tops SuccessFactors RSS, 1433628100 (audit row 16): no type stated; posted Sep 24. */
export const TOPS_NO_TYPE_RSS_ITEM = `<item><title><![CDATA[Representiative Dist Shipping DAYS (Lancaster, NY, US, 14086)]]></title><description><![CDATA[<p><strong>Salary:</strong> $17.00 - $18.00</p><div><H2>SUMMARY</H2><p>The mission of all Tops associates is to adhere to the Tops vision of providing a friendly neighborhood store that saves the customer time and money. A Shipping Clerk works with management during the order selection shift.</p></div>]]></description><pubDate>Thu, 24 Sep 2026 0:00:00 GMT</pubDate><link>https://careers.northeastgrocery.com/Tops/job/Lancaster-Representiative-Dist-Shipping-DAYS-NY-14086/1433628100/?feedId=null</link></item>`;

/**
 * The career-site pages the collector now reads for an RSS item captured on
 * 2026-10-19: its search-table row and its posting page. Title, place,
 * description, date, and URL are the item's own.
 */
export function topsPostingFromRssItem(item: string): {
  url: string;
  row: string;
  page: string;
} {
  const field = (name: string) =>
    new RegExp(
      `<${name}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${name}>`,
    ).exec(item)?.[1] ?? "";
  const [, title = "", place = ""] =
    /^(.*\S)\s*\(([^()]+)\)\s*$/.exec(field("title")) ?? [];
  const url = field("link").replace(/\?.*$/, "");
  const [locality = "", region = "", , postalCode = ""] = place.split(", ");
  const posted = new Date(field("pubDate"));
  return {
    url,
    row: successFactorsTableRow(new URL(url).pathname, title, place, ""),
    page: successFactorsPostingPage({
      title,
      description: field("description"),
      listed: [place],
      address: [locality, region, postalCode],
      datePosted: posted.toUTCString(),
    }),
  };
}

/** boards-api.greenhouse.io/v1/boards/tegnainc/jobs/5152224007 (audit row 25). */
export const TEGNA_PHOTOJOURNALIST = {
  absolute_url:
    "https://boards.greenhouse.io/tegnainc/jobs/5152224007?gh_jid=5152224007",
  internal_job_id: 4639532007,
  location: { name: "WGRZ-TV Buffalo" },
  metadata: [
    {
      id: 4955467007,
      name: "Employee Type",
      value: "Full-time = 80-100hrs/bi-weekly",
      value_type: "single_select",
    },
    {
      id: 5685575007,
      name: "Work Location Type",
      value: "On-site",
      value_type: "single_select",
    },
  ],
  id: 5152224007,
  title: "Photojournalist",
  company_name: "TEGNA Inc.",
  first_published: "2026-06-02T15:06:30-04:00",
  content:
    "&lt;p&gt;WGRZ-TV Buffalo seeks a Photojournalist.&lt;/p&gt;&lt;p&gt;TEGNA offers two medical plan options for full and part-time employees.&lt;/p&gt;&lt;p&gt;$20.50 - $21 USD&lt;/p&gt;",
};

/**
 * jobs.ashbyhq.com/centivo/65ee4f56-cca2-4754-b69b-c6660bb16c3d (audit row
 * 10): the posting 43North links to. Its JSON-LD states FULL_TIME.
 */
export const CENTIVO_ASHBY_PAGE = `<html><head><title>Benefit Plan Configuration Specialist - Plan Build @ Centivo</title></head><body><script type="application/ld+json">${JSON.stringify(
  {
    "@context": "https://schema.org/",
    "@type": "JobPosting",
    title: "Benefit Plan Configuration Specialist - Plan Build",
    description:
      "<p>Centivo is hiring a Benefit Plan Configuration Specialist.</p>",
    datePosted: "2026-10-05",
    hiringOrganization: { "@type": "Organization", name: "Centivo" },
    employmentType: "FULL_TIME",
    baseSalary: {
      "@type": "MonetaryAmount",
      currency: "USD",
      value: {
        "@type": "QuantitativeValue",
        minValue: 30.29,
        maxValue: 35.1,
        unitText: "HOUR",
      },
    },
    jobLocationType: "TELECOMMUTE",
  },
)}</script></body></html>`;

/** jobs.buffalostate.edu/postings/8518 (audit row 9), its labeled fields. */
export const BUFFALO_STATE_8518_PAGE = `<html><head><title>Buffalo State University Applicant Portal | Lecturer 10 Months (Pool Posting)</title></head><body><main><table>
<tr><th>Position Title</th>
                      <td>Lecturer 10 Months (Pool Posting)</td></tr>
<tr><th>Posting Date</th>
                      <td>07/01/2025</td></tr>
<tr><th>Salary Range</th>
                      <td>$4,500 per 3 credit hour course</td></tr>
<tr><th>FTE</th>
                      <td>Part-Time</td></tr>
</table><p>The department is accepting applications to fill a part-time position as a Clinical Supervisor in the Buffalo State Speech-Language-Hearing Clinic.</p></main></body></html>`;

/** www.ubjobs.buffalo.edu/postings/65071 (audit row 34): an empty salary field. */
export const UB_65071_SALARY = "$0.00";

/** westherrjobs.com/position/accountant/ (whole-board scan): misparsed as $62–$353.20 a year. */
export const WEST_HERR_ACCOUNTANT_PAY = "Base Wage: $62,353.20- $65,000.00/yr";

/** A UB posting's salary field misparsed as $20–$951.40 (whole-board scan). */
export const UB_DECIMAL_SALARY = "Salary Range: $20,951.40 - $21,600.00";

/** westherrjobs.com/position/customer-service-representative/: the automated audit's pay false positive. */
export const WEST_HERR_CSR_PAGE_TEXT =
  "Customer Service Representative Location: Buffalo, NY FLSA Status: Non Exempt Base Wage: $16.00 – $20.00/hr. Potential Compensation with bonus and/or commission: $17.00 – $45.00/hr. Inquire Now";

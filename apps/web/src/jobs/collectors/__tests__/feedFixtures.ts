// Trimmed from live responses captured 2026-09-25. Descriptions are shortened;
// structure, URLs, IDs, titles, and dates are verbatim.

/**
 * One row of the RMK table layout (careers.northeastgrocery.com/Tops/search/,
 * careers.nypa.gov/search/), trimmed from the live page on 2026-10-26.
 */
export function successFactorsTableRow(
  path: string,
  title: string,
  location: string,
  date: string,
): string {
  return `<tr class="data-row"><td class="colTitle" headers="hdrTitle"><span class="jobTitle hidden-phone"><a href="${path}" class="jobTitle-link">${title}</a></span><div class="jobdetail-phone visible-phone"><span class="jobTitle visible-phone"><a class="jobTitle-link" href="${path}">${title}</a></span><span class="jobLocation visible-phone"><span class="jobLocation"> ${location} </span></span><span class="jobDate visible-phone">${date} </span></div></td><td class="colLocation hidden-phone" headers="hdrLocation"><span class="jobLocation"> ${location} </span></td><td class="colDate hidden-phone" nowrap="nowrap" headers="hdrDate"><span class="jobDate">${date} </span></td><td class="hidden-phone"></td></tr>`;
}

/** An RMK table-layout search page: its total label and these rows. */
export function successFactorsSearchPage(
  total: number,
  rows: readonly string[] = [],
): string {
  return `<!DOCTYPE html><html><body><div class="pagination-well"><span class="paginationLabel" aria-label="Results 1 – 25">Results <b>1 – 25</b> of <b>${total}</b></span></div><table id="searchresults"><tbody>${rows.join("")}</tbody></table></body></html>`;
}

/** careers.rich.com tile layout: one tile, trimmed from the live page on 2026-10-26. */
export const successFactorsTileSearchPage = `<!DOCTYPE html><html><body><span id="tile-search-results-label">Showing 1 to 25 of 152 Jobs</span><ul id="job-tile-list" class="container job-list" data-per-page="25"><li class="job-tile job-id-1418716100 job-row-index-1" data-url="/job/Buffalo-Captain-Atrium-Banquet-NY-14213/1418716100/" data-row-index="1"><div class="job-tile-cell"><div class="row job job-row"><div class="col-md-12 sub-section sub-section-desktop hidden-xs hidden-sm"><div class="oneline"><div class="tiletitle"><span class="sr-only">Title</span><span class="col-md-12 section-title title" role="heading" aria-level="2"><a class="jobTitle-link" href="/job/Buffalo-Captain-Atrium-Banquet-NY-14213/1418716100/"> Captain - Atrium Banquet </a></span></div></div><div class="oneline"><div id="job-1418716100-desktop-section-city" class="section-field city"><span class="section-label"> City </span><div id="job-1418716100-desktop-section-city-value">Buffalo </div></div><div id="job-1418716100-desktop-section-state" class="section-field state"><span class="section-label"> State </span><div id="job-1418716100-desktop-section-state-value"> NY </div></div><div id="job-1418716100-desktop-section-country" class="section-field country"><span class="section-label"> Country/Region </span><div id="job-1418716100-desktop-section-country-value">US </div></div></div></div></div></div></li><li class="job-tile job-id-1443496200 job-row-index-2" data-url="/job/Lodi-Forklit-Operator-Material-Handler-%28ShippingWarehouse%29-Shift-1-CA-95240/1443496200/" data-row-index="2"><div class="job-tile-cell"><div class="row job job-row"><div class="col-md-12 sub-section sub-section-desktop hidden-xs hidden-sm"><div class="oneline"><div class="tiletitle"><span class="col-md-12 section-title title"><a class="jobTitle-link" href="/job/Lodi-Forklit-Operator-Material-Handler-%28ShippingWarehouse%29-Shift-1-CA-95240/1443496200/"> Forklit Operator [Material Handler (Shipping/Warehouse)] - Shift 1 </a></span></div></div><div class="oneline"><div id="job-1443496200-desktop-section-city" class="section-field city"><div id="job-1443496200-desktop-section-city-value">Lodi </div></div><div id="job-1443496200-desktop-section-state" class="section-field state"><div id="job-1443496200-desktop-section-state-value"> CA </div></div><div id="job-1443496200-desktop-section-country" class="section-field country"><div id="job-1443496200-desktop-section-country-value">US </div></div></div></div></div></div></li></ul></body></html>`;

export interface SuccessFactorsPostingFixture {
  title: string;
  description: string;
  /** The places the page lists, first one first ("Depew, NY, US, 14043"). */
  listed: readonly string[];
  /** The microdata address: locality, region, postal code. */
  address: readonly [string, string, string];
  datePosted: string;
}

/**
 * An RMK posting page (/job/…/<id>/), trimmed from the live pages on
 * 2026-10-26: schema.org microdata, the listed places, and the description.
 */
export function successFactorsPostingPage(
  posting: SuccessFactorsPostingFixture,
): string {
  const [locality, region, postalCode] = posting.address;
  const places = posting.listed
    .map(
      (place, index) =>
        `<span class="jobGeoLocation">${index > 0 ? '<span class="jobGeoLocationPin glyphicon glyphicon-map-marker" aria-hidden="true"></span>' : ""}${place} </span>`,
    )
    .join(" ");
  return `<!DOCTYPE html><html><head><title>${posting.title} Job Details | Northeast Grocery</title></head><body><div class="jobDisplayShell" itemscope="itemscope" itemtype="http://schema.org/JobPosting"><span itemprop="jobLocation" itemscope itemtype="http://schema.org/Place"><span itemprop="address" itemscope itemtype="http://schema.org/PostalAddress"><meta itemprop="addressLocality" content="${locality}"><meta itemprop="addressRegion" content="${region}"><meta itemprop="postalCode" content="${postalCode}"><meta itemprop="addressCountry" content="US"></span></span><meta itemprop="datePosted" content="${posting.datePosted}"><meta itemprop="validThrough" content="Sun Nov 01 04:00:00 UTC 2026"><meta itemprop="hiringOrganization" content="Northeast Grocery"><h1><span xml:lang="en-US" lang="en-US" itemprop="title" data-careersite-propertyid="title" class="rtltextaligneligible">${posting.title} </span></h1><div class="joblayouttoken"><span class="joblayouttoken-label">Location: </span><span data-careersite-propertyid="location"><p id="job-location" class="jobLocation job-location-inline">${places}</p></span></div><span xml:lang="en-US" lang="en-US" itemprop="description" data-careersite-propertyid="description" class="rtltextaligneligible"><span class="jobdescription">${posting.description}</span></span></div></body></html>`;
}

/** www.ubjobs.buffalo.edu/postings/search.atom */
export const peopleAdminAtom = `<?xml version="1.0" encoding="UTF-8"?>
<feed xml:lang="en-US" xmlns="http://www.w3.org/2005/Atom" xmlns:pa="www.ubjobs.buffalo.edu">
  <id>tag:www.ubjobs.buffalo.edu,2005:/postings/search</id>
  <link rel="alternate" type="text/html" href="https://www.ubjobs.buffalo.edu"/>
  <link rel="self" type="application/atom+xml" href="https://www.ubjobs.buffalo.edu/postings/search.atom"/>
  <title>University of Buffalo: All Jobs</title>
  <updated>2026-09-24T16:10:11-04:00</updated>
  <entry>
    <id>https://www.ubjobs.buffalo.edu/postings/64503</id>
    <published>2026-09-24T16:10:09-04:00</published>
    <updated>2026-09-24T16:10:11-04:00</updated>
    <link rel="alternate" type="text/html" href="https://www.ubjobs.buffalo.edu/postings/64503"/>
    <title>Research Operations Coordinator, UBMD Pediatrics - Department of Pediatrics</title>
    <content>&lt;div&gt;UBMD Pediatrics is recruiting a Research Operations Coordinator.&lt;/div&gt;</content>
    <author>
      <name>Pediatrics             </name>
    </author>
    <pa:lookup_full_part_time>University at Buffalo is an affirmative action/equal opportunity employer.</pa:lookup_full_part_time>
  </entry>
  <entry>
    <id>https://www.ubjobs.buffalo.edu/postings/64504</id>
    <published>2026-09-25T10:05:14-04:00</published>
    <updated>2026-09-25T10:05:14-04:00</updated>
    <link rel="alternate" type="text/html" href="https://www.ubjobs.buffalo.edu/postings/64504"/>
    <title>Postdoctoral Associate, 	Structural Biology Department</title>
    <content>&lt;div&gt;A Postdoctoral Research Associate position.&lt;/div&gt;</content>
    <author>
      <name>Structural Biology</name>
    </author>
  </entry>
</feed>`;

/**
 * www.ubjobs.buffalo.edu/postings/64704, captured 2026-10-16 (rows trimmed).
 * Its Atom entry was published 2026-10-07.
 */
export const ubPostingPage = `<table>
  <tr><th>Position Title</th>
                      <td>Postdoctoral Associate, Materials Design and Innovation</td></tr>
  <tr><th>Job Type</th>
                      <td>Full-Time</td></tr>
  <tr><th>Salary Range</th>
                      <td>$60,000</td></tr>
  <tr><th>Posted</th>
                      <td>09/02/2026</td></tr>
  <tr><th>Deadline for applicants</th>
                      <td>Open Until Filled</td></tr>
</table>`;

/** jobs.buffalostate.edu/postings/8470, captured 2026-10-16 (rows trimmed). */
export const buffaloStatePostingPage = `<table>
  <tr><th>Posting Date</th>
                      <td>04/01/2025</td></tr>
  <tr><th>Budget Title</th>
                      <td>Office Assistant 1 (Keyboarding)</td></tr>
  <tr><th>FTE</th>
                      <td>Full-Time</td></tr>
  <tr><th>Appointment Type</th>
                      <td>Temporary</td></tr>
  <tr><th>Application Deadline Date</th>
                      <td></td></tr>
  <tr><th>Open Until Filled</th>
                      <td>Yes</td></tr>
</table>`;

/** www.ubjobs.buffalo.edu/postings/search — the heading carries the count. */
export function peopleAdminSearchPage(total: number): string {
  return `<!DOCTYPE html><html><body><h3 class="no-pad-bottom pad-left result-section " tabindex="-1">View Results
  <span class='smaller muted'>(${total}
    )</span></h3></body></html>`;
}

/**
 * westherrjobs.com/position/sales-manager/ and /sales-assistant/, captured
 * 2026-10-16: the Divi text modules in page order, lists trimmed.
 */
export function westHerrPositionPage(
  title: string,
  baseWage: string,
  potential: string,
): string {
  const module = (inner: string) =>
    `<div class="et_pb_module et_pb_text"><div class="et_pb_text_inner">${inner}</div>\n\t\t\t</div>`;
  return `<!DOCTYPE html><html><body><header>${module(
    '<p><a href="https://www.westherr.com/" target="_blank" rel="noopener" title="West Herr Automotive Group">WestHerr.com</a></p>',
  )}</header><div id="et-main-area">${[
    `<h1>${title}</h1>`,
    `<ul style="padding: 0;">
<li><strong style="color: #057ac0;">Reports To:</strong> General Manager/Director of Operations</li>
<li><strong style="color: #057ac0;">Location:</strong> Buffalo, Rochester, Syracuse, NY</li>
<li><strong style="color: #057ac0;">FLSA Status:</strong> Exempt</li>
<li><strong style="color: #057ac0;">Base Wage:</strong> ${baseWage}</li>
<li id="compensation"><strong style="color: #057ac0;">Potential Compensation with bonus and/or commission:</strong> ${potential}</li>
</ul>`,
    "Share this position with a friend:",
    "<h2>The West Herr Way:</h2>",
    "<p>At West Herr, we’re all about our customers. Because we don’t sell, we serve. That’s the West Herr way.</p>\n",
    "<h2>What To Expect:</h2>",
    `<p><strong>As a ${title} for West Herr, you’ll also:</strong></p>\n<ul>\n<li>Create meaningful employment and career paths</li>\n</ul>`,
    "<h2>Openings at the <br />following locations:</h2>",
    '<h3 class="position-location-headers">Buffalo</h3><ul class="position-location-list"><li>Audi of Buffalo</li></ul>',
    "<h2>Voted Best Place to Work</h2>\n<h3>every year since 2005</h3>",
  ]
    .map(module)
    .join("")}</div><footer>${module(
    "Copyright © 2026 West Herr Auto Group",
  )}</footer></body></html>`;
}

/** westherrjobs.com/wp-json/wp/v2/position?_embed=wp:term (terms trimmed). */
export const wordPressPositions = [
  {
    id: 5964,
    date: "2026-08-14T09:39:45",
    date_gmt: "2026-08-14T13:39:45",
    slug: "vehicle-accessories-outside-sales-professional",
    status: "publish",
    type: "position",
    link: "https://westherrjobs.com/position/vehicle-accessories-outside-sales-professional/",
    title: { rendered: "Vehicle Accessories Outside Sales Professional" },
    content: { rendered: "", protected: false },
    location: [4],
    "position-type": [17],
    _embedded: {
      "wp:term": [
        [],
        [{ id: 4, name: "Buffalo, NY", slug: "buffalo", taxonomy: "location" }],
        [{ id: 17, name: "Sales", slug: "sales", taxonomy: "position-type" }],
      ],
    },
  },
  {
    id: 5949,
    date: "2026-06-19T07:49:27",
    date_gmt: "2026-06-19T11:49:27",
    slug: "parts-warehouse-shipping-receiving-clerk",
    status: "publish",
    type: "position",
    link: "https://westherrjobs.com/position/parts-warehouse-shipping-receiving-clerk/",
    title: { rendered: "Parts Warehouse Shipping &#038; Receiving Clerk" },
    content: { rendered: "", protected: false },
    location: [4, 5, 6],
    "position-type": [44, 16],
    _embedded: {
      "wp:term": [
        [],
        [
          { id: 4, name: "Buffalo, NY", slug: "buffalo", taxonomy: "location" },
          {
            id: 5,
            name: "Rochester, NY",
            slug: "rochester",
            taxonomy: "location",
          },
          {
            id: 6,
            name: "Syracuse, NY",
            slug: "syracuse",
            taxonomy: "location",
          },
        ],
        [
          {
            id: 44,
            name: "Parts Department",
            slug: "parts-department",
            taxonomy: "position-type",
          },
          {
            id: 16,
            name: "Service",
            slug: "service",
            taxonomy: "position-type",
          },
        ],
      ],
    },
  },
];

/** UKG `JobBoardView/LoadSearchResults` rows (ECMC and People Inc., trimmed). */
export const ukgOpportunities = [
  {
    Id: "0b6f4c1e-2f53-4c8e-9a3e-6f1d2c9b7a10",
    Featured: false,
    Title: "Senior Technical Asst Info Systems (NY Helps) - FT - Day Shift",
    RequisitionNumber: "SENIO005611",
    FullTime: true,
    JobCategoryName: "Information Technology",
    Locations: [
      {
        Id: "561354d8-bd83-49ce-8c93-bab3820dc2c6",
        LocalizedName: "Information Systems",
        Address: {
          Line1: "462 Grider St",
          Line2: null,
          City: "Buffalo",
          PostalCode: "14215",
          State: { Code: "NY", Name: "New York" },
          Country: { Code: "USA", Name: "United States" },
        },
      },
    ],
    PostedDate: "2026-09-24T14:02:11.12Z",
    BriefDescription: "HOURS: 8 hour day shift",
    JobLocationType: 1,
    OpportunityType: 0,
  },
  {
    Id: "c8275765-8d0b-4874-be7b-7d522bab8a25",
    Featured: false,
    Title: "Direct Support Professional - PT",
    RequisitionNumber: "DIREC004410",
    FullTime: false,
    JobCategoryName: "Direct Support",
    Locations: [
      {
        Id: "139906e0-d7d7-4afc-8107-415df4dc99d8",
        LocalizedName: "Williamsville Day Program",
        Address: {
          City: "Williamsville",
          PostalCode: "14221",
          State: { Code: "NY", Name: "New York" },
          Country: { Code: "USA", Name: "United States" },
        },
      },
      {
        Id: "239906e0-d7d7-4afc-8107-415df4dc99d8",
        LocalizedName: "Rochester Residence",
        Address: {
          City: "Rochester",
          PostalCode: "14623",
          State: { Code: "NY", Name: "New York" },
          Country: { Code: "USA", Name: "United States" },
        },
      },
    ],
    PostedDate: "2026-09-28T19:28:12.839Z",
    BriefDescription: "Support individuals in day programs.",
    JobLocationType: 1,
    OpportunityType: 0,
  },
];

/** A UKG `OpportunityDetail` page; the posting is an inline script literal. */
export function ukgDetailPage(
  description: string,
  fields: { PostedDate?: string; UpdatedDate?: string } = {},
): string {
  const detail = {
    Id: "0b6f4c1e-2f53-4c8e-9a3e-6f1d2c9b7a10",
    Title: "Senior Technical Asst Info Systems (NY Helps) - FT - Day Shift",
    Description: description,
    PayRangeVisible: false,
    ...fields,
  };
  return `<!DOCTYPE html><html><body><script>
    $(function () {
        var opportunity = new US.Opportunity.CandidateOpportunityDetail(${JSON.stringify(detail)});
        var applicantSourceId = null;
    });
  </script></body></html>`;
}

/** Canisius University's iCIMS portal `/sitemap.xml` (trimmed to two jobs). */
export const icimsSitemap = `<?xml version='1.0' encoding='utf-8'?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://canisiusuniversity-puzzlehr.icims.com/jobs/search</loc></url><url><loc>https://canisiusuniversity-puzzlehr.icims.com/jobs/12350/facilities-operations-coordinator/job</loc><lastmod>2026-09-24T09:29:46-04:00</lastmod></url><url><loc>https://canisiusuniversity-puzzlehr.icims.com/jobs/12165/human-resources-coordinator/job</loc><lastmod>2026-09-02T14:12:46-04:00</lastmod></url></urlset>`;

/** An iCIMS `?in_iframe=1` job page's JobPosting JSON-LD (Canisius, trimmed). */
export function icimsJobPage(title: string, id: string, slug: string): string {
  const posting = {
    validThrough: "2027-09-24T04:00:00.000Z",
    employmentType: "FULL_TIME",
    "@type": "JobPosting",
    baseSalary: {
      minValue: 25.65,
      maxValue: 25.65,
      "@type": "MonetaryAmount",
      currency: "USD",
    },
    salaryCurrency: "USD",
    description: `<h2>Position Overview</h2><p>Now Hiring! ${title}</p>`,
    directApply: true,
    title,
    "@context": "http://schema.org",
    url: `https://canisiusuniversity-puzzlehr.icims.com/jobs/${id}/${slug}/job`,
    hiringOrganization: {
      "@type": "Organization",
      name: "Canisius University",
      sameAs: "https://www.canisius.edu/",
    },
    jobLocation: [
      {
        address: {
          addressCountry: "US",
          streetAddress: "UNAVAILABLE",
          "@type": "PostalAddress",
          postalCode: "UNAVAILABLE",
          addressLocality: "Buffalo",
          addressRegion: "NY",
          postOfficeBoxNumber: "UNAVAILABLE",
        },
        "@type": "Place",
      },
    ],
    datePosted: "2026-09-24T04:00:00.000Z",
    occupationalCategory: "Education",
  };
  return `<!DOCTYPE html><html><head><script type="application/ld+json">${JSON.stringify(posting)}</script></head><body></body></html>`;
}

/** careers.ctg.com `/api/jobs?state=New York` rows (trimmed). */
export const icimsCareerSiteJobs = [
  {
    data: {
      slug: "17676",
      language: "en-us",
      req_id: "17676",
      title: "Infrastructure Analyst II",
      description:
        "Are you ready to join a growing team? CTG is seeking to fill an Infrastructure Analyst II opening for our client. Location: Buffalo, NY Duration: 12 months",
      location_name: "Buffalo, New York",
      city: "Buffalo",
      state: "New York",
      country: "United States",
      country_code: "US",
      postal_code: "14201",
      employment_type: "CONTRACTOR",
      hiring_organization: "Computer Task Group, Inc",
      posted_date: "2026-09-24T18:24:00+0000",
      posting_expiry_date: "2026-10-24T04:00:00+0000",
      apply_url: "https://usjobs-ctg.icims.com/jobs/17676/login",
      tags4: ["Contract"],
      tags5: ["No"],
    },
  },
  {
    data: {
      slug: "17502",
      language: "en-us",
      req_id: "17502",
      title: "General Counsel",
      description:
        "CTG is seeking to fill a General Counsel position. Location: Buffalo, NY (Hybrid Remote)",
      location_name: "Buffalo, New York",
      city: "Buffalo",
      state: "New York",
      country: "United States",
      country_code: "US",
      postal_code: "14201",
      employment_type: null,
      hiring_organization: "Computer Task Group, Inc",
      posted_date: "2026-09-02T16:27:00+0000",
      posting_expiry_date: "2027-09-02T04:00:00+0000",
      apply_url: "https://usjobs-ctg.icims.com/jobs/17502/login",
      tags4: ["Internal"],
      tags5: ["Hybrid"],
    },
  },
];

/**
 * Delaware North's Findly search rows (trimmed): one requisition posted to
 * both the public and internal portals, plus a Florida venue.
 */
export const findlySearchResults = [
  {
    job: {
      id: 23912687,
      ref: "54986",
      ats_portalid: "iCIMS-External",
      clientid: "2026-54986",
      title: "IT Administrative Assistant",
      description:
        '<div data-field="overview" class="jd-overview"><p><h2>The opportunity</h2></p></div>',
      company_name: "Delaware North Companies",
      primary_address: "250 Delaware Ave",
      primary_city: "Buffalo",
      primary_state: "NY",
      primary_zip: "14202",
      primary_country: "US",
      job_type: "Full-Time",
      open_date: "2026-09-24T09:08:36",
      close_date: "2036-09-24T09:08:36",
      url: "https://careers.delawarenorth.com/job/23912687/it-administrative-assistant-buffalo-ny/",
      seo_url:
        "https://us-careers-delawarenorth.icims.com/jobs/54986/it-administrative-assistant/job/login",
    },
  },
  {
    job: {
      id: 23912688,
      ref: "54986",
      ats_portalid: "iCIMS-Internal",
      clientid: "2026-54986",
      title: "IT Administrative Assistant",
      description:
        '<div data-field="overview" class="jd-overview"><p><h2>The opportunity</h2></p></div>',
      company_name: "Delaware North Companies",
      primary_address: "250 Delaware Ave",
      primary_city: "Buffalo",
      primary_state: "NY",
      primary_zip: "14202",
      primary_country: "US",
      job_type: "Full-Time",
      open_date: "2026-09-24T09:08:44",
      close_date: "2036-09-24T09:08:44",
      url: "https://careers.delawarenorth.com/job/23912688/it-administrative-assistant-buffalo-ny/",
      seo_url:
        "https://internal-delawarenorth.icims.com/jobs/54986/it-administrative-assistant/job/login",
    },
  },
  {
    job: {
      id: 23685574,
      ref: "54062",
      ats_portalid: "iCIMS-Hourly",
      clientid: "2026-54062",
      title: "Cook, Maria and Enzo's Ristorante",
      description:
        '<div data-field="overview" class="jd-overview"><p><h2>The opportunity</h2></p></div>',
      company_name: "Delaware North Companies",
      primary_address: "1560 Buena Vista Dr",
      primary_city: "Lake Buena Vista",
      primary_state: "FL",
      primary_zip: "32830",
      primary_country: "US",
      job_type: "Full-Time",
      open_date: "2026-08-10T13:09:01",
      close_date: "2036-08-10T13:09:01",
      url: "https://careers.delawarenorth.com/job/23685574/cook-maria-and-enzos-ristorante-lake-buena-vista-fl/",
      seo_url:
        "https://ushourly-careers-delawarenorth.icims.com/jobs/54062/cook%2c-maria-and-enzo%27s-ristorante/job/login",
    },
  },
];

/** One Infor Landmark `JobSearchList` row (Kaleida Health, fields trimmed). */
export function inforListRow(
  requisition: number,
  posting: number,
  title: string,
  location: string,
  workType: string,
  postedOn: string,
) {
  return {
    resourceId: `JobPosting[JobPostingSet](1000,${requisition},${posting})`,
    busClassName: "JobPosting",
    navigations: ["JobPostingDisplayNav"],
    fields: {
      Description: { size: 100, mutable: true, value: title, required: true },
      _op_Description_spc_translation_cp_: { size: 100, value: title },
      HROrganization: {
        size: 4,
        stateValues: [{ label: "Kaleida Health", value: "1000" }],
        value: "1000",
      },
      JobRequisition: { size: 9, value: requisition, required: true },
      JobPosting: { symbolicKey: true, size: 4, value: posting },
      LocationOfJob: {
        size: 1,
        delimiter: ":",
        type: "array",
        value: location,
      },
      _op_WorkType_prd_Description_spc_translation_cp_: {
        size: 100,
        value: workType,
      },
      PostingDateRange_prd_Begin: { size: 8, value: postedOn },
      IsHotJob: { size: -1, value: false },
    },
    representativeText: "Job Posting",
  };
}

/** An Infor Landmark `JobSearchList?pageop=load&output=json` page. */
export function inforListPage(
  rows: readonly unknown[],
  recordCount: number,
  nextPageUrl: string | null = null,
): string {
  return JSON.stringify({
    dataViewSet: {
      pagingInfo: {
        sortOrderName: "JobPosting.ByPostDateBeginSet",
        pageSize: rows.length,
        hasNext: nextPageUrl !== null,
        isAscending: false,
      },
      rangeViewKey: "JobPosting[JobPostingSet](1000,_niu_,_niu_)",
      data: rows,
      recordCount,
      listUrl:
        "https://css-tenant-prd.inforcloudsuite.com/hcm/Jobs/list/JobPosting.JobSearchList?csk.JobBoard=KH-EXTERNAL&csk.HROrganization=1000&pagesize=20",
      pagingUrls: nextPageUrl === null ? {} : { nextPageUrl },
    },
  });
}

/** An Infor Landmark `JobPostingDisplay?pageop=load` form (fields trimmed). */
export function inforPostingForm(
  description: string,
  salary = "0 - 0  per hour",
): string {
  return JSON.stringify({
    resourceId: "JobPosting[JobPostingSet](1000,25544,1)",
    busClassName: "JobPosting",
    navigations: ["ViewJobApplicationFormNav", "JobSearchNav"],
    fields: {
      _op_PositionDescription_spc_translation_cp_: {
        size: 2048000,
        value: description,
      },
      _op_FormattedSalaryRangeAmountWithCurrencyCodeAndPayRate_spc_translation_cp_:
        { size: 2048000, value: salary },
      PostingDateRange_prd_End: { size: 8, value: "00000000" },
      _op_ApplyButtonLabel_spc_translation_cp_: {
        size: 2048000,
        value: "Apply",
      },
    },
    status: "COMPLETED",
  });
}

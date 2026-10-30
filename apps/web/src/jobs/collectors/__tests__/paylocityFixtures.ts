/**
 * Trimmed copies of Paylocity Recruiting pages read on 2026-10-30: the
 * Buffalo Pumps public board (window.pageData) and one posting page's
 * JobPosting JSON-LD. Descriptions are shortened; the Ohio and internal rows
 * are copied from other boards' shapes to exercise the scope filter; the
 * unplaced row is Lactalis's (its page has no JSON-LD).
 */

const pumpsOffice = {
  LocationId: 4515870,
  ModuleId: 16418,
  Name: "ALSC Buffalo Pumps - Office",
  Address: "874 Oliver Street",
  Address2: null,
  Metro: null,
  City: "North Tonawanda",
  State: "NY",
  Zip: "14120",
  Country: "USA",
  County: null,
};

/** The fields that differ between rows of one board. */
interface BoardJobFields {
  readonly JobId: number;
  readonly JobTitle: string;
  readonly LocationName: string | null;
  readonly PublishedDate: string;
  readonly IsInternal: boolean;
  readonly JobLocation: typeof pumpsOffice | null;
  readonly IsRemote: boolean;
}

const boardJob = (fields: BoardJobFields) => ({
  ShouldDisplayLocation: true,
  Description: "  Job Summary· Performs sales department essential duties",
  HiringDepartment: null,
  IndeedRemoteType: 2,
  ...fields,
});

export const paylocityBoardPageData = {
  CookieBannerScriptSource: "98db1eea-2404-4e1c-9ea8-782edb1eb1f8",
  Departments: ["All Departments", "Unspecified"],
  IsLeadJoinEnabled: true,
  Jobs: [
    boardJob({
      JobId: 4590510,
      JobTitle: "Account Manager/Inside Sales",
      LocationName: "ALSC Buffalo Pumps - Office",
      PublishedDate: "2026-10-15T14:18:31-05:00",
      IsInternal: false,
      JobLocation: pumpsOffice,
      IsRemote: false,
    }),
    boardJob({
      JobId: 2052077,
      JobTitle: 'CNC Machinist - 2nd or 3rd Shift {"quoted"}',
      LocationName: "ALSC Buffalo Pumps - Shop",
      PublishedDate: "2026-10-15T14:00:16-05:00",
      IsInternal: false,
      JobLocation: { ...pumpsOffice, Name: "ALSC Buffalo Pumps - Shop" },
      IsRemote: false,
    }),
    boardJob({
      JobId: 3000001,
      JobTitle: "Research Engineer",
      LocationName: "Dayton Office",
      PublishedDate: "2026-10-20T09:00:00-05:00",
      IsInternal: false,
      JobLocation: {
        ...pumpsOffice,
        Name: "Dayton Office",
        Address: "1 Example Way",
        City: "Oakwood",
        State: "OH",
        Zip: "45419",
      },
      IsRemote: false,
    }),
    boardJob({
      JobId: 4464102,
      JobTitle: "Customer Business Lead",
      LocationName: null,
      PublishedDate: "2026-10-22T09:00:00-05:00",
      IsInternal: false,
      JobLocation: null,
      IsRemote: false,
    }),
    boardJob({
      JobId: 3000002,
      JobTitle: "Internal Transfer: Shift Lead",
      LocationName: "ALSC Buffalo Pumps - Shop",
      PublishedDate: "2026-10-21T09:00:00-05:00",
      IsInternal: true,
      JobLocation: pumpsOffice,
      IsRemote: false,
    }),
  ],
  ModuleId: "16418",
  ModuleTitle: "Buffalo Pumps",
};

export const paylocityBoardHtml = `<!DOCTYPE html><html><head><title>Buffalo Pumps</title></head><body>
<div id="app"></div>
<script>
  window.addEventListener("load", function () {
    var applyLinks = document.querySelectorAll("a.apply");
  });
</script>
<script>
    window.pageData = ${JSON.stringify(paylocityBoardPageData)};
</script>
</body></html>`;

export const paylocityPostingHtml = `<!DOCTYPE html><html><head>
<script type="application/ld+json">${JSON.stringify({
  "@context": "https://schema.org",
  "@type": "JobPosting",
  title: "Account Manager/Inside Sales",
  datePosted: "2026-10-15T19:18:46-05:00",
  hiringOrganization: {
    "@type": "Organization",
    name: "Air & Liquid System Corporation - Buffalo Pumps & Office",
  },
  description:
    "<p><u><strong>Job Summary</strong></u></p><p>· Performs sales department essential duties, including technical and commercial quotation development.</p>",
  jobLocation: {
    "@type": "Place",
    address: {
      "@type": "PostalAddress",
      streetAddress: "874 Oliver Street",
      addressLocality: "North Tonawanda",
      addressRegion: "NY",
      postalCode: "14120",
      addressCountry: "US",
    },
  },
  baseSalary: {
    "@type": "MonetaryAmount",
    currency: "USD",
    value: {
      "@type": "QuantitativeValue",
      minValue: 70000.0,
      maxValue: 85000.0,
      unitText: "YEAR",
    },
  },
})}</script>
<script>
    window.pageData = {"jobTitle":"Account Manager/Inside Sales","moduleName":"Buffalo Pumps","showSocialWidget":true};
</script>
</head><body></body></html>`;

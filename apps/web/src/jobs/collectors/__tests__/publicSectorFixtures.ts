/**
 * Trimmed copies of live public-sector pages read on 2026-10-23: the
 * StateJobsNY public vacancy table and vacancy pages, and the RecruitFront
 * shared job board and posting pages. Contact names and emails are replaced.
 */

const stateJobsRow = (
  id: string,
  title: string,
  posted: string,
  due: string,
  agency: string,
  county: string,
) => `
      <tr class="odd">
      <td>${id}</td>
        <td><a title="${title}" href="vacancyDetailsView.cfm?id=${id}">${title}</a></td>
        <td>12</td>
        <td>${posted}</td>
        <td>${due}</td>
        <td>${agency}</td>
        <td>${county}</td>
      </tr>`;

export const stateJobsVacancyTable = `<!DOCTYPE html><html><body><div id="content">
<table class="stripedTable" id="vacancyTable" summary="for layout only">
  <thead><tr><th>Item&nbsp;#</th><th>Title</th><th>Grade</th><th>Posted</th><th>Deadline</th><th>Agency</th><th>County</th></tr></thead>
  <tbody>
${stateJobsRow("227586", "Service and Repair Mechanic &#x28;Motor Equipment&#x29; Allegany State Park", "10&#x2f;23&#x2f;26", "11&#x2f;01&#x2f;26", "Parks, Recreation & Historic Preservation, Office of ", "Cattaraugus")}
${stateJobsRow("216588", "Clinical Physician 2", "08&#x2f;14&#x2f;26", "11&#x2f;30&#x2f;26", "Corrections and Community Supervision, Department of ", "Wyoming")}
${stateJobsRow("227700", "Highway Maintenance Worker 1", "10&#x2f;23&#x2f;26", "11&#x2f;06&#x2f;26", "Transportation, Department of", "Monroe")}
  </tbody>
</table></div></body></html>`;

const row = (label: string, value: string) =>
  `<p class="row"><span class="leftCol"><a href="/assets/help/vacancyReviewHelp.cfm#x" title="help" class="help"></a>${label}</span><span class="rightCol">${value}</span></p><div class="spacer"></div>`;

export function stateJobsVacancyPage({
  agency,
  title,
  salary,
  employment,
  appointment,
  county,
  street,
  city,
  zip,
  posted,
  due,
}: {
  agency: string;
  title: string;
  salary: string;
  employment: string;
  appointment: string;
  county: string;
  street: string;
  city: string;
  zip: string;
  posted: string;
  due: string;
}): string {
  return `<!DOCTYPE html><html><body><div id="content">
<h2>Review Vacancy</h2>
<div class="columnReport">
  ${row("Date Posted", ` ${posted}`)}
  ${row("Applications Due", due)}
  ${row("Vacancy ID", "227586")}
</div>
<div class="columnReport" id="vacancyDetails">
  <div id="information">
    ${row("NY HELPS", "No")}
    ${row("Agency", agency)}
    ${row("Title", title)}
    ${row("Occupational Category", "Skilled Craft, Apprenticeship, Maintenance")}
    ${row("Salary Grade", "12")}
    ${row("Bargaining Unit", "OSU - Operational Services Unit (CSEA)")}
    ${row("Salary Range", salary)}
    ${row(" Employment Type ", employment)}
    ${row(" Appointment Type ", `\n\t\t\t\t\t\t${appointment}\n\t\t\t\t\t`)}
    ${row("Internship", "No")}
    ${row(" Jurisdictional Class ", "\n\t\t\t\t\t\tNon-competitive Class\n\t\t\t\t\t")}
  </div>
  <div id="schedule">
    ${row(" Telecommuting allowed? ", "No")}
  </div>
  <div id="location">
    ${row(" County ", ` ${county}`)}
    ${row(" Street Address ", ` ${street}`)}
    <p class="row"> <span class="leftCol"> </span><span class="rightCol">2373 ASP Route 1</span> </p>
    ${row(" City ", ` ${city}`)}
    ${row(" State", "NY")}
    ${row(" Zip Code", zip)}
  </div>
  <div id="jobspecifics">
    ${row(" Duties Description ", "Performs journey-level mechanical work on light, medium and heavy duty vehicles.<br />&bull; Performs engine repairs.")}
    ${row(" Minimum Qualifications ", "Four years of experience as an automotive or diesel mechanic.")}
    ${row(" Additional Comments ", "Must possess a valid NYS driver&#x2019;s license.")}
  </div>
  <div id="contact">
    ${row(" Name ", " Jane Example")}
    ${row(" Email Address ", " jobs&#x40;example.gov")}
    <h5 class="heading">Address</h5>
    ${row(" Street ", " 1 Example Way")}
    ${row(" City ", " Albany")}
  </div>
</div>
</div></body></html>`;
}

export const stateJobsMechanicPage = stateJobsVacancyPage({
  agency: "Parks, Recreation &amp; Historic Preservation, Office of ",
  title: "Service and Repair Mechanic (Motor Equipment) Allegany State Park",
  salary: "From $52694 to $64321 Annually",
  employment: "Full-Time",
  appointment: "Permanent",
  county: "Cattaraugus",
  street: "Allegany State Park",
  city: "Salamanca",
  zip: "14779",
  posted: "10&#x2f;23&#x2f;26",
  due: "11&#x2f;01&#x2f;26",
});

export const stateJobsPhysicianPage = stateJobsVacancyPage({
  agency: "Corrections and Community Supervision, Department of ",
  title: "Clinical Physician 2",
  salary: "From $33.80 to $33.80 Hourly",
  employment: "Per Diem",
  appointment: "Temporary",
  county: "Wyoming",
  street: "TBD",
  city: "TBD",
  zip: "",
  posted: "08&#x2f;14&#x2f;26",
  due: "11&#x2f;30&#x2f;26",
});

const boardRow = (
  district: string,
  tenant: string,
  jid: string,
  title: string,
  pay: string,
  zip: string,
) =>
  `<tr><td style="min-width:;">${district}</td><td style="min-width:;"><a href='https://${tenant}.recruitfront.com/JobPosting.aspx?JID=${jid}' target='_new'>${title}</a></td><td style="min-width:;"></td><td style="min-width:;">${pay}</td><td style="min-width:;">${zip}</td></tr>`;

export const recruitFrontBoard = `<!DOCTYPE html><html><body><form>
<table class="table table-striped table-bordered data-table dt-responsive" width="100%" id='MainContent_g'>
<thead><tr><th>District</th><th>Position Title</th><th>Job Number</th><th>Pay Scale</th><th>Zip Code</th></tr></thead>
<tbody>${boardRow("Kenmore Tonawanda UFSD", "ktufsd", "92075", "Cook FT - Kenmore West High School", "Starting $16.50/hr-commensurate with experience", "")}${boardRow("Shenendehowa Central School District", "shenschools", "92076", "Special Education Teacher Aide", "$22.14/hr.", "12065")}${boardRow("Genesee Valley BOCES", "gvboces", "92074", "Teacher Aide", "NYS Minimum Wage", "14454")}${boardRow("Genesee Valley BOCES", "gvboces", "92070", "School Bus Driver", "NYS Minimum Wage", "14020")}</tbody>
</table></form></body></html>`;

export function recruitFrontPostingPage({
  tenant,
  jid,
  district,
  title,
  city,
  zip,
  baseSalary,
}: {
  tenant: string;
  jid: string;
  district: string;
  title: string;
  city: string;
  zip: string;
  baseSalary?: unknown;
}): string {
  const posting = {
    "@context": "http://schema.org",
    "@type": "JobPosting",
    title,
    description: "<p><strong>Hours</strong>: 7:00 a.m. &ndash; 2:00 p.m.</p>",
    identifier: `2148-${jid}`,
    url: `https://${tenant}.recruitfront.com/jobposting?JID=${jid}`,
    datePosted: "2026-10-23T00:00:00-04:00",
    hiringOrganization: { "@type": "Organization", name: district },
    jobLocation: [
      {
        "@type": "Place",
        address: {
          "@type": "PostalAddress",
          addressCountry: "US",
          addressLocality: city,
          addressRegion: "NY",
          postalCode: zip,
        },
      },
    ],
    baseSalary,
    qualifications: "",
    validThrough: "2026-11-05T00:00:00-05:00",
  };
  return `<!DOCTYPE html><html><head><script type="application/ld+json">${JSON.stringify(posting)}</script></head><body><h3>Job Opening Information ${title}</h3></body></html>`;
}

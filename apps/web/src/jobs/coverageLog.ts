/**
 * Every change to what the jobs board covers: the employer source list (the
 * coverage universe: the 43North portfolio board plus the employer registry
 * in sourceDefinitions.json; collectorConfigs.ts is generated) and the rules that admit or count a posting. The
 * methodology page publishes this list, newest first. Add an entry in the same
 * change that moves a source or a rule.
 */
export interface CoverageChange {
  /** ISO date the change took effect. */
  readonly date: string;
  readonly change: string;
}

export const COVERAGE_LOG: readonly CoverageChange[] = [
  {
    date: "2026-11-17",
    change:
      "Added 14 Western New York employers found by checking the careers pages of the largest employers with 2024 Department of Labor benefit-plan filings that we did not read yet: Astronics, JSC Management Group, Seneca Holdings, Reid Petroleum, LandPro Equipment, Maplevale Farms, Hunt Real Estate, RPCI Oncology, Chautauqua Opportunities, P&A Administrative Services, Dynabrade, Innovative Concepts in Entertainment, Medical Health Associates of Western New York and Dimar Manufacturing.",
  },
  {
    date: "2026-10-30",
    change:
      "Added 11 employers: Target, Dick's Sporting Goods, BJ's Wholesale Club and Ryder at their Western New York stores and sites, WKBW-TV, Extra Space Storage, HP Hood's Batavia plant, Tronconi Segarra & Associates, Graham Corporation, CUBRC, and New View Alliance (Gateway-Longview). FeedMore WNY's openings are now read from its job board. Buffalo Pumps, Lactalis and Planned Parenthood of Central & Western New York are read in full from their job boards instead of one posting each.",
  },
  {
    date: "2026-10-23",
    change:
      "Added public-sector and manufacturing sources: New York State agency vacancies in the eight Western New York counties (StateJobsNY), 18 Western New York school districts and BOCES that post on RecruitFront, General Motors' Tonawanda and Lockport plants, and Calspan.",
  },
  {
    date: "2026-10-19",
    change:
      "Fully remote openings open to US applicants at Western New York companies (43North portfolio companies and employers in our source list) are listed again, labeled Remote (US), and left out of every Western New York count. On-site and hybrid roles elsewhere, and remote roles limited to other countries, stay out.",
  },
  {
    date: "2026-10-19",
    change:
      "A refresh in which one source loses more than 15% of its postings (sources with 20 or more) or more than 25% of its employers (sources with 4 or more) keeps the previous postings and flags the source for a person to review.",
  },
  {
    date: "2026-10-16",
    change:
      "43North board listings posted more than 90 days ago, or more than 30 days ago when the employer's own posting could not be confirmed, are no longer published. 43North postings that name no Western New York place are no longer kept in the published data; public pages already left them out.",
  },
];

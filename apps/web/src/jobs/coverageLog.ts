/**
 * Every change to what the jobs board covers: the sources in
 * `sourceDefinitions.json` and the rules that admit or count a posting
 * (`jobScope.ts`). The methodology page publishes this list, newest first.
 * Add an entry in the same change that moves a source or a rule;
 * `coverageLog.test.ts` fails when the source list moves without one.
 */
interface CoverageChange {
  /** ISO date the change took effect. */
  readonly date: string;
  readonly change: string;
}

export const COVERAGE_LOG: readonly CoverageChange[] = [
  {
    date: "2026-12-25",
    change:
      "Added 116 employers, each read and checked against its own pages first: Columbus McKinnon, Crosby's, National Property Management Associates, Frontier Science & Technology Research Foundation, Journey's End Refugee Services, UBMD Orthopaedics & Sports Medicine, Colton RV, William Mattar Accident Lawyers, Valu Home Centers, Frank's Basement Systems, Diversified Manufacturing, Watson's Chocolates, Total Wrecking, Westminster Community Charter School, Independent Nursing Care, Empire Coating, Buffalo Biodiesel, C-P Flexible Packaging, HUNT Mortgage, Shults Nissan, Pinnacle Community Services, Retina Consultants of WNY, Employer Services Corporation, Westfield Family Physicians, Taber Industries, Frank R. Laurri MD & Associates, Hearts for the Homeless, Bank of Holland, maurices, West Seneca Central School District, Flow Safe, Lancaster Central School District, Pine Woods Animal Hospital, BankOnBuffalo, Christe's Restaurant, Package Design & Supply, Brent Industries, Ellicott Street Animal Hospital, Dunkirk City School District, Go! Calendars Toys & Games, Agri-Business Child Development, Sweet Home Central School District, CPL, Springville-Griffith Institute Central School District, Baschmann Services, Mental Health Association in Chautauqua County, Valley View Farms, NetPlus Alliance, Tonawanda City School District, Wavepoint, Gold Star Feed & Grain, Brighton Securities, Alden Central School District, Albion Central School District, Baskin-Robbins, Paint of WNY, Rally House, Iroquois Central School District, Suit-Kote, Asurion, Pioneer Central School District, PathStone, Texas Roadhouse, Alzheimer's Association, Circuit Clinical, Brook + Whittle, JCC Buffalo, O’Connell Electric, Premium Mortgage, The Summit Federal Credit Union, Cheektowaga Central School District, PharmaCann, Fairbanks Scales, Alcott HR, Calgon Carbon, Canal Bank, Center for Employment Opportunities, Cheektowaga-Sloan Union Free School District, ClearChoice, Citi, Cleveland Hill Union Free School District, ConServe, Universal Stainless, DuPont, Excelco, Fisher Associates, Jazzboline Restaurant & Bar, Just for Kids, JN White, Kids Empire, Kinsley Power Systems, Lake Mariner Data, Miller Environmental Group, Mohawk Global, Murphy and Nolan, North Collins Central School District, Penn Power Group, Popli Design Group, Pilot, Price Brothers, Reikart House, Say Yes Buffalo, Sono Bello, Southwestern Central School District, Store Space Self Storage, First Learning, Sun Environmental, TPi Arcade, Total Senior Care, West Side Pet Clinic, Westwood Country Club, Window Nation, West Valley Central School District, Wilbert's U-Pull It, ZeptoMetrix Biological Laboratories and Volunteer Lawyers Project.",
  },
  {
    date: "2026-12-25",
    change:
      "Added 67 employers, each read and checked against its own pages first: TJX, Five Below, Michaels, Aspen Dental, Denny's, Runnings, WellNow Urgent Care, TEKsystems, Valvoline Instant Oil Change, 7-Eleven, Bath & Body Works, Arby's, T-Mobile, Safelite, Whole Foods Market, Taco Bell, KFC, Pizza Hut, Tractor Supply, Cintas, XPO, Starbucks, Oak Orchard Health, Modern Disposal Services, Chipotle, Aldi, Walgreens, Spectrum, Allied Universal, Citizens Bank, Ford, Discount Tire, Dunkin', Jimmy John's, Shake Shack, Nike, P.F. Chang's, Love's, EssilorLuxottica, Bass Pro Shops, Floor & Decor, UPS, Sodexo, Compass Group, CarMax, Robert Half, Grainger, Hubbell, Sunbelt Rentals, Genuine Parts Company (NAPA), Terracon, Molina Healthcare, McKesson, Quest Diagnostics, OneMain Financial, Rent-A-Center, TruGreen, Arcadis, Octapharma Plasma, Applied Industrial, Skechers, HCR Home Care, Conduent, Baxter, D'Youville University, Mental Health Advocates of Western New York and Buffalo Public Schools.",
  },
  {
    date: "2026-12-25",
    change:
      "Added 59 employers, each read and checked against its own pages first: PCB Piezotronics, Allient, McGard, Capital Management Services, Stark Tech, Five Star Bank, Spectrum Human Services, National Airlines, National Air Cargo, Amherst Central School District, Dent Neurologic Institute, DiVal Safety Equipment, Creative Food Ingredients, Chapin International, Kee Safety, Brooks-TLC Hospital System, John W. Danforth, Hanes Supply, Orville's Appliance, Kreher's Farm Fresh Eggs, ConnectLife, Cornerstone Community Federal Credit Union, Stellar Technology, Good Carbon Co, Gerber Ciano Kelly Brady, Lexington Co-op, Pfannenberg, P&G Steel Products, Community Care of WNY, Thomann Asphalt, Lutheran Social Services Group, Voss Manufacturing, Neighborhood Legal Services, Power Drives, Firstsource Advantage, Weber Knapp, Sinatra Management, Pharmacy Innovations, Media Sales Plus, Zehnder Rittling, Irish Industrial Gases, Anderson Precision, VIA Visually Impaired Advancement, Snyder Industries, DWC Mechanical, Northtowns Ambulatory Surgery Center, OneBridge Benefits, Clarity Wellness Community, Complete Payroll, Health System Services, Avarint, Country Club of Buffalo, Girl Scouts of Western New York, Hohl Industrial Services, William S. Hein, Niagara's Choice Federal Credit Union, Hearty Helpings, Park Country Club and Orthodent Laboratory.",
  },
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

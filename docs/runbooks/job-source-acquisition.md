# Job source acquisition experiments

Discovery output is a candidate, not an approved recurring source. Preserve source URLs, employer/tenant identity, exact location evidence, observation time, source-policy evidence, unsuccessful attempts and costs that could not be measured. Archives and search snippets discover sources; current authoritative feeds verify postings. Do not treat absence from a partial API window as proof of novelty.

## Integrating a reviewed source

The canonical registry, taxonomy and p0 records live under `gtm/jobs-research/`. Generate runtime configurations with:

```sh
node apps/web/scripts/generate-job-collector-configs.mjs
pnpm --filter @buffalo/web exec prettier --write src/jobs/collectorConfigs.ts
```

For Lever, optional `leverLocations` in the p0 record contains exact source location labels. Generation preserves these as `locationFilters`; the collector sends repeated `location` parameters, ORed by the documented API. This bounds the source inventory to those labels. It does not discover additional location labels or establish complete WNY coverage. Refresh the scope as discovery finds new locations. A page/job cap yields an incomplete inventory, not evidence that omitted jobs closed.

Run a source through the actual pipeline locally:

```sh
pnpm --filter @buffalo/web exec tsx scripts/refresh-jobs.ts --dry-run --source=<canonical-source-id>
```

Inspect source health and snapshot validation separately. A source can collect successfully while the overall candidate snapshot fails the aggregate drop guard. The git snapshot may be much older than production; do not bypass the guard to make an experiment pass. Follow the release runbook before any publication. A dry run never certifies a production deployment.

## Comparing strategies

`apps/web/src/jobs/acquisitionExperiment.ts` counts URL-distinct observations and cross-strategy overlap. It removes tracking parameters and resolves Lever detail/application URL variants. It does not resolve all employer aliases or semantic duplicates. Supply the complete public CSV identity set from `/data/jobs/jobs.csv`, check its count against the matching snapshot summary, and preserve its timestamp. Without a complete identity baseline, new-job counts remain unknown. Policy-eligible counts require an explicit reviewed status and evidence URL; this accounting module does not grant rights or access.

Use comparable discovery budgets and document sample selection before interpreting relative yields. Record model billing and manual/development work separately from HTTP request volume. Unknown costs are null, not zero. Collection speed alone does not measure cost per maintained job.

## Rechecking a fixed cohort

`apps/web/scripts/jobs-acquisition-recheck.ts` accepts a JSON array of `{ sourceUrl, observedAt, ids }` first observations. Each source URL must match an already registered automated collector. It writes a new observation file and refuses to overwrite an existing one:

```sh
pnpm --filter @buffalo/web exec tsx scripts/jobs-acquisition-recheck.ts --cohort /absolute/path/first-observation.json --out /absolute/path/new-observation.json
```

Preserve first observations. The worker reports source status, IDs, failures, collection duration and overlap with the cohort. A partial or failed inventory cannot prove disappearance. A missing listing is not independent proof of closure. Seven-day persistence stays null until at least seven days have elapsed and a complete inventory is available; normal job closure must not be counted as a source reliability defect. The worker does not publish, send notifications, schedule itself or estimate unobserved costs.

## November 4 experiment state

Five Lever employers were registered locally after reviewing the platform's [published-posting documentation](https://github.com/lever/postings-api). This supports the public collection route, not a blanket content relicensing grant. The Oracle collector remains disconnected from runtime dispatch because Oracle describes its CE requisition endpoints as [internal-use-only](https://docs.oracle.com/en/cloud/saas/human-resources/farws/api-recruiting-ce-job-requisitions.html). Other unresolved candidates remain outside recurring ingestion. Detailed local evidence is in the untracked `founder/research/acquisition-engine-2026-11-04/` directory; preserve it separately when moving checkouts.

On November 17 the Oracle question was rechecked for Dollar General (about 273 WNY postings on `ibxwjb.fa.ocs.oraclecloud.com`, site `CX_1`). The API host's robots.txt is a 404, so robots allows it, but Oracle's documentation still says the CE requisition endpoints are "only for Oracle internal use", and `careers.dollargeneral.com`'s sitemap lists no postings. It stays unregistered until Dollar General or Oracle permits the read.

## SchoolSpring, ADP Workforce Now, isolved Hire, CivicPlus and MyCivilService

Added November 17 from the 11/13 employer sweep. Each was checked against its live robots.txt and dry-run read-only before registration.

- `schoolspring-board` reads `api.schoolspring.com` (robots.txt 404), the JSON the public board front end uses: a paged listing and count per board domain, then one detail per posting. The WNYRIC regional board plus Williamsville's own board; district boards checked (Lake Shore, North Collins) were subsets of WNYRIC. A posting shared by two boards is read once. Pay only when the district displays it (`payDisplay`).
- `adp-workforce-now` reads the public career-center requisitions JSON per employer `cid` (no robots.txt: `/robots.txt` redirects to sign-in). `$skip` counts from 1 and pages hold 20 rows. Pay is the employer's own `SalaryRange` line. The host is throttled to one request every 500 ms for all tenants.
- `isolved-hire-sitemap` reads each isolved Hire / ApplicantPro tenant's `/sitemap.xml`, then each `/jobs/{id}.html` page's JSON-LD JobPosting. A page without a JobPosting is dropped. The tenant robots.txt disallows only admin and internal-job paths.
- `civicplus-jobs` reads one CivicPlus `Jobs.aspx` list page, only the configured categories, each with the employer that posts there. The full text loads through a postback, so descriptions stay null. These sites set `Crawl-delay: 10`; the adapter makes one request per run.
- `mycivilservice-portal` reads a county civil-service portal's server-rendered list, only the configured job-opening sections (exam announcements are left out). A configured section that disappears fails the source instead of reading zero.

## Crelate, Pinpoint and Workable feeds

`crelate-rss` records use `crelateTenant` in p0; generation verifies it against the fixed `https://jobs.crelate.com/portal/{tenant}/rss` path. Attribute anonymous-client jobs to the actual recruiting agency, with staffing-agency source tier. Unknown dates stay unknown. Crelate collection verifies a matching same-tenant JobPosting on each scoped detail page and withholds records with explicit past expiration or unverifiable metadata; feed membership alone does not certify activity. Detail failures prevent complete inventory evidence. Conflicting localities are preserved as evidence while the display stays regional; do not invent client employers or precise coordinates.

`pinpoint-postings-json` records use the tenant's `/postings.json` endpoint. The runtime dispatcher admits explicit New York/WNY structured locations, rather than Buffalo words in a title. The complete source inventory is validated before filtering; malformed rows, conflicting duplicate IDs or caps prevent a complete result. Posting identity is distinct from nested job/requisition identity. Salary requires the source visibility flag. Deprecated `/jobs.json` is not a substitute.

`workable-xml-stream` is wired for bounded streaming of the fixed global feed, with a separate 120-second/1.5 GB default budget and caller-overridable limits up to 2 GB. It preserves supplied outbound URLs and deduplicates reference IDs while retaining relevant location relationships. It requires valid XML closure and clean EOF; capped, malformed, failed or rate-limited reads are incomplete. Global syndication membership is not employer closure evidence, even after a complete read. The refresh therefore does not treat this adapter as authoritative for closures.

As of November 4, Workable's live collector attempt returned HTTP 429. Its taxonomy record remains manual and produces no automatic runtime source. A local replay of the earlier incomplete 500 MB prefix extracted 117 candidate identities but correctly reported partial. This is parser/scale evidence, not a successful live full-feed certification. LaBine's stale recruiting source is also held manual. Do not enable either merely to make counts larger. Current integration evidence is in the untracked `founder/research/feed-integration-2026-11-04/` directory.

## Workday employers read from their own career sites

Added November 18. Since 11/16 Cloudflare in front of `*.myworkdayjobs.com` answers the collector with a bot challenge (see [robots.txt](robots.md)). Fifteen employers that run Workday also publish the same requisitions on a careers site of their own, or on another system they publish to, and each robots.txt allows the paths below. Each was dry-run read-only against the live site before registration.

An employer moving off a board keeps its source: the definition's `collector` changes in place, with the same `sourceId`. Each adapter takes the posting's ATS requisition id (`R-0618201`, `J291750`) as `externalId`, which is the id the Workday read used, so job ids, slugs and first-seen dates carry over, and the Workday board is no longer read for that employer, so nothing lists twice. `careerSites.test.ts` fails when two automatic sources name the same organization or read the same board.

- `phenom-career-site` reads `/us/en/search-results?qstate=New York` (or `/global/en/`). The first page's city facet names every city the state's postings are in; each WNY city is then listed on its own (`&qcity=Buffalo&size=100`, one page; the sites answer up to 500 a page) and each WNY posting's own page (`/job/{reqId}`) read for its description. A closed posting answers 410. Postings of equal rank trade places between page reads (Family Dollar's 33 Buffalo postings showed 27 distinct ids across four pages of ten), so a city that needs more than one page and comes up short pages through once more, then reports a partial read. CVS, Advance Auto Parts, Dollar Tree, Family Dollar, Thermo Fisher, US Foods, O'Reilly, Panera.
- `eightfold-career-site` reads `/api/pcsx/search` around Buffalo within 160 km without remote roles, then `/api/pcsx/position_details`. Both paths are named `Allow` in the site's robots.txt. Northrop Grumman (`jobs.northropgrumman.com`). M&T's `mtb.eightfold.ai` answers 403 "PCSX is not enabled", so M&T has no Eightfold read.
- `talentbrew-location-pages` reads the state's location page (`/location/new-york-jobs/{org}/6252001-5128638/3`, then `/2` ...), because TalentBrew's robots.txt disallows `/search-jobs/`, then each WNY posting's JobPosting. Wegmans, Petco. AT&T's `www.att.jobs` sends response headers larger than Node's fetch accepts (`UND_ERR_HEADERS_OVERFLOW`), so AT&T stays on Workday.
- `target-job-search` posts the form `corporate.target.com/api/jobsearch` sends, within 200 km of Buffalo, then reads each WNY posting's JobPosting.
- `jsonld-sitemap` reads a sitemap of posting pages whose path names the place (`/job/{title}/{city}-{st}/{id}/`), keeps the WNY ones and reads their JobPosting, with its baseSalary when stated. Dick's Sporting Goods; its robots.txt sets `Crawl-delay: 10`, which `CRAWL_DELAY_HOSTS` in `hostThrottle.ts` keeps, since the robots guard does not read Crawl-delay.
- `paradox-career-site` reads `/jobs?filter[state]=New York` pages (`window.__PRELOAD_STATE__`) and each WNY posting's JobPosting. Highmark Health, including Allegheny Health Network's Westfield Memorial Hospital.
- Travelers runs on the existing `findly-search-api` adapter (`careers.travelers.com` searches `jobsapi-google.m-cloud.io`).
- Roswell Park's careers page also links the Roswell Park Care Network's Paylocity board (`RPCI-Oncology PC`), which is already read as the `RPCI Oncology` source. The hospital's own postings are only on Workday.

These sites are read page by page, so `CAREER_SITE_HOSTS` paces each host at one request a second; the registry test fails when a career-site source's host is missing from it. Pay is only what the posting states: Phenom and Eightfold postings carry it in their description text, and the JobPosting adapters keep a stated `baseSalary` (an empty one is no pay).

No legitimate second source was found for M&T, Moog, Roswell Park's hospital postings, KeyBank, Seneca Gaming, BJ's, Ingram Micro, Northwest Bank, SUNY Erie, Bonadio, Independent Health, NBT, General Mills, General Motors, Audacy, GEICO, Scripps, Alkegen, Integer, Nexstar, Reworld, Rochester Regional Health, Ryder, Saputo, Southern Tier Brewing, Smucker, Winland Foods, Xylem and Extra Space Storage. Their careers pages link only to Workday, or the host answers a bot challenge (NBT, Ingram Micro, General Motors, Integer, Rochester Regional Health, Alkegen, GEICO's Imperva block), or, for Extra Space, its agent API (`/api/mcp/jobs`, allowed) names no public page for postings missing from its sitemap. They stay on Workday and keep their postings for five days after their last good read.

## More employers read from their own sites

Added November 19, each dry-run read-only against the live site first (WNY postings published by the dry run in parentheses), each robots.txt allowing the paths read.

- Excellus BCBS (27) and Lowe's (16) run on Phenom, so they use `phenom-career-site`. Univera Healthcare's Phenom site (`careers.univerahealthcare.com`) lists the same requisitions as a subset of Excellus's, so only Excellus is registered and Univera is an alias; two sources would list each posting twice. A posting open to several New York offices lists Buffalo among its locations, and the adapter keeps it when Buffalo is one of them.
- `nfta-job-notices` reads the Niagara Frontier Transportation Authority's `jobs.nfta.com/jobPosts.aspx` list (no robots.txt) and each `job.aspx?id=` notice (30). Notices carry schema.org microdata; the "Hourly Rate" or "Salary" row is kept in the Authority's own words. A banner headline ("_PAID CDL TRAINING_ ...") is replaced by the notice's own title.
- `erie-county-job-postings` reads the County's Job Postings table at `www3.erie.gov/employment/job-postings` (19). A row is either the County's own notice page (read for its description) or a link to the County's NEOGOV board, which is linked to apply and never fetched, because `governmentjobs.com/robots.txt` disallows every crawler but the search engines. Rows for the Medical Center, the Community College, the Library and the Water Authority are left out; each is its own employer. A lone "Starting $43,370" is kept as a minimum.

Looked at and left unread: Buffalo Public Schools (bot challenge), City of Buffalo (403), National Grid (403), GEICO (403), NBT, Ingram Micro, Alkegen, Integer and General Motors (bot challenge or 403), M&T (Eightfold "PCSX is not enabled"), UB and Buffalo State (robots.txt disallows all), ECMC (UKG `JobBoardView` disallowed), Gibraltar (UKG board only). Amazon's public search lists nine WNY postings; hourly fulfillment roles are on a separate site.

## Dry runs against a current published baseline

When git's bundled snapshots are older than production, use an isolated directory containing the checksum- and schema-validated published `jobs-snapshot.json`, `job-descriptions.json` and `first-seen.json` files:

```sh
pnpm --filter @buffalo/web exec tsx scripts/refresh-jobs.ts --dry-run --baseline-dir=/absolute/path/to/published-baseline --source=<comma-separated-source-ids>
```

`--baseline-dir` is rejected without `--dry-run`. Missing baseline files fail rather than silently using bundled inputs. The regular publication paths and validation/drop guards are unchanged. Preserve the storage pointer and compare its jobs timestamp/count with the live API before treating this as a production comparison. Reading the current snapshot does not publish the experiment or certify the source's distribution terms.

## Staged shared-infrastructure sources

`haley-rss` is wired into acquisition dispatch and the config generator for documented tenant `/rss/rss.smpl` feeds. It validates agency attribution, same-host HTTPS application URLs, explicit New York geography by default, XML completeness, caps, duplicate identities, source expiry and generic recruiting pools. The scope predicate can be supplied for a different market. The two November4 candidates remain manual: first-observation detail verification and a working feed are separate from a recurring expiry check and public distribution scope.

`collectors/sunyDiscovery.ts` returns campus-directory candidates with original URLs, deadline text and pool/directory flags. It never promotes them to jobs or follows their ATS links. A directory's continuing membership is not proof a requisition remains available. Preserve malformed-row/completeness issues and verify originals through approved routes before source admission. New index-discovered sources stay manual until identity, pools, current worksite and publication scope are reviewed.

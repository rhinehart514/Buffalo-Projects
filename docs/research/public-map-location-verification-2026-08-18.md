# Public map location verification

Date checked: 2026-08-18

This is a source-verification note for public Jobs and Events map records that
currently resolve only to a city/area or have no physical geometry. It does not
change production code or data.

## What the counts mean

The current Jobs source snapshot was generated 2026-08-12 and contains 791
active openings from 65 sources. The current public event index contains 125
records; applying the map's current-date filter for 2026-08-18 leaves 125
current or recurring records. The map collapses openings by organization and
event occurrences by series, so the counts below are source records that could
benefit from a place identity, not a promise that every opening is performed
at the organization's public office.

The address classifications are deliberately narrow:

- **Verified single WNY address safe to map** means a first-party source gives a
  stable organization or venue anchor. It is safe for an organization/place
  pin, not automatically an exact worksite for every city-level or remote
  opening.
- **Multiple WNY locations** means the organization has more than one relevant
  Western New York site. It needs separate place identities or listing-level
  site evidence; one employer pin would be misleading.
- **Remote, region-wide, or list-only** means the source does not identify a
  physical place, or explicitly includes remote/multi-region work.
- **Conflicting or insufficient evidence** means a current first-party street
  address was not found, or the available address is stale, indirect, or not
  tied to the current listing.

## Highest-value job findings

Ranked by current openings in the source snapshot. These employers are currently
represented in the map as city/area or multi-location claims.

| Rank | Employer and openings | Source location signal | First-party location finding | Classification and map consequence |
| --- | --- | --- | --- | --- |
| 1 | **Moog — 193** | 192 `Buffalo, NY`; 1 `Niagara Falls, NY` | Moog publishes several WNY facilities: corporate headquarters at **400 Jamison Road, Elma**, additional Elma facilities, **500 Jamison Road, East Aurora**, and **6686 Walmore Road, Niagara Falls**. The careers page calls the company headquartered in Buffalo but does not turn a city label into one worksite. ([facilities](https://www.moog.com/contact-us/moog-facilities.html), [contact](https://www.moog.com/contact-us/), [careers](https://www.moog.com/careers/our-work.html)) | **Multiple WNY locations.** Do not pin all 193 openings to Elma or a Buffalo centroid. Reconcile each opening's source facility before creating place-specific pins. |
| 2 | **Roswell Park Comprehensive Cancer Center — 127** | Hospital/building labels, plus Amherst satellite labels | Main campus: **665 Elm Street, Buffalo** (Elm and Carlton campus). First-party locations also identify **Scott Bieler Amherst Center, 203 Park Club Lane, Williamsville**, **RPCI Amherst Center, 100 College Parkway, Williamsville**, and Niagara Falls care locations. ([locations](https://www.roswellpark.org/locations), [campus](https://www.roswellpark.org/welcome/campus), [patient directions](https://www.roswellpark.org/become-patient/have-question)) | **Multiple WNY locations.** A Roswell Park main-campus place can be created, but the 127 building-labeled openings must not be collapsed with Amherst/Niagara roles without listing-level reconciliation. |
| 3 | **ACV Auctions — 35** | 27 Buffalo-only; 8 multi-city listings that include Buffalo | Headquarters: **640 Ellicott Street, Suite 321, Buffalo**. ([contact](https://www.acvauctions.com/contact), [remarketing center](https://www.acvauctions.com/remarketing-centers/acv-auctions)) | **Verified single WNY organization anchor.** Safe to map ACV's Buffalo identity at 640 Ellicott; retain multi-city and remote semantics on the individual openings instead of implying all 35 are on-site. |
| 4 | **Seneca Buffalo Creek Casino / Seneca Gaming Corporation — 32** | 31 Buffalo; 1 Niagara Falls | Seneca Buffalo Creek Casino: **1 Fulton Street, Buffalo**. Seneca Niagara Resort & Casino is a separate WNY property at **310 Fourth Street, Niagara Falls**. ([Buffalo Creek contact](https://senecabuffalocreekcasino.com/contact/), [Buffalo Creek property](https://senecacasinos.com/our-properties/seneca-buffalo-creek-casino/), [Niagara property](https://senecacasinos.com/our-properties/seneca-niagara-resort-casino/)) | **Multiple WNY locations.** Create separate Buffalo Creek and Niagara place identities; do not represent the parent organization with one pin. |
| 5 | **Rich Products Corporation — 18** | All `Buffalo, NY, US` | Rich's published legal/contact pages identify global headquarters at **One Robert Rich Way, Buffalo, NY 14213**. Rich also describes a Buffalo campus/subsidiary move to **1120 Niagara Street**, so the HQ is an anchor rather than proof of every worksite. ([terms](https://richs.com/terms-and-conditions-of-use/), [privacy](https://richs.com/privacy/), [Buffalo campus article](https://richs.com/rich-products-digs-into-niagara-street-as-roar-logistics-sets-sights-on-oliver-gear-building/)) | **Verified single WNY organization anchor.** Safe to map the Rich organization at One Robert Rich Way; add additional places only when an opening source names them. |
| 6 | **Northrop Grumman (Amherst) — 18** | All `United States-New York-Buffalo` | The employer's Amherst careers page identifies the **Wehrle Drive Facility**. A current official job detail describes Amherst Systems in Buffalo, and the official facility datasheet gives **1740 Wehrle Drive, Buffalo, NY 14221-7032**. ([Amherst careers](https://www.northropgrumman.com/careers/amherst), [current job detail](https://ngc.wd1.myworkdayjobs.com/en-US/Northrop_Grumman_External_Site/job/Senior-Director-of-Programs_R10224002), [facility datasheet](https://cdn.northropgrumman.com/-/media/Project/Northrop-Grumman/ngc/what-we-do/air/joint-threat-emitter-jte/joint-threat-emitter-jte-datasheet.pdf?rev=2ccf9ae567ce4bb4b575fb2d985d7813)) | **Verified single WNY organization/site anchor.** 1740 Wehrle is the first-party address to verify against the source before replacing the current Buffalo-area fallback; it should not be confused with a separate Wehrle address. |
| 7 | **M&T Bank — 14** | 9 Buffalo; 2 Amherst; 1 Getzville; 1 Niagara Falls; 1 Blasdell | M&T describes its headquarters in Buffalo and a broad branch network; current openings span five WNY location labels. Its careers privacy address (One M&T Plaza) is the career-site operator address, not a worksite for all 14 openings. ([careers](https://www.mtb.com/careers), [careers privacy](https://www.mtb.com/help-center/bank-policies/privacy/careers), [investor FAQ](https://ir.mtb.com/shareholder-information/investor-faqs), [Buffalo branch](https://locations.mtb.com/ny/buffalo/bank-branches-and-atms-buffalo-ny-30.html)) | **Multiple WNY locations.** Keep opening locations as coverage until a source gives a specific branch or office; do not use One M&T Plaza as a universal job pin. |
| 8 | **Centivo — 12** | 5 Buffalo; 7 Buffalo plus Remote | Buffalo headquarters: **199 Scott Street, Suite 800, Buffalo, NY 14204**. Centivo also states it has a New York City office and distributed teams. ([contact](https://centivo.com/get-in-touch/), [working at Centivo](https://centivo.com/working-at-centivo/), [privacy](https://centivo.com/privacy-policy/)) | **Verified single WNY organization anchor with remote caveat.** Map the Buffalo organization at 199 Scott; leave remote and non-Buffalo coverage unpinned. |
| 9 | **ARCA — 10** | 5 Buffalo; 5 Buffalo plus Philadelphia | ARCA publishes **6010 North Bailey Avenue, Amherst, NY 14226** as its contact address and lists Buffalo/Philadelphia hiring coverage. ([contact](https://www.arcaindustries.com/contact-us/), [careers](https://www.arcaindustries.com/careers/)) | **Verified single WNY organization anchor with multi-region caveat.** 6010 N Bailey is safe for the Buffalo organization identity; do not assign the Philadelphia-inclusive listings to it without further source detail. |
| 10 | **The Bonadio Group — 9** | 6 Buffalo; 3 East Aurora | Bonadio's official Western New York offices are **100 Corporate Parkway, Suite 200, Amherst, NY 14226** (named “Buffalo” office) and **100 Riley Street, East Aurora, NY 14052**. ([office directory](https://www.bonadio.com/about/office-locations/), [Buffalo office](https://www.bonadio.com/about/office-locations/buffalo/), [East Aurora office](https://www.bonadio.com/about/office-locations/east-aurora/)) | **Multiple WNY locations.** Represent Amherst and East Aurora separately; the source's “Buffalo” label is itself an Amherst address. |
| 11 | **SUNY Erie Community College — 8** | City Campus (3 + one explicit 121 Ellicott), North Campus (2), South Campus (2) | The college publishes three campus addresses: **121 Ellicott Street, Buffalo**, **6205 Main Street, Williamsville**, and **4041 Southwestern Boulevard, Orchard Park**. ([campus visits](https://www.ecc.edu/admissions-and-aid/visit.html), [official transcript form](https://www.ecc.edu/_resources/assets/pdf/SUNY%20Erie%20Transcript%20Request.pdf), [strategic plan](https://www.ecc.edu/_resources/assets/pdf/StrategicPlan%202023-2025%20Final_8.29.23_Final.pdf)) | **Multiple WNY locations.** Use three campus/place identities. The explicit 121 Ellicott opening is address-ready; city/north/south labels need campus-specific mapping. |
| 12 | **Peeva — 7** | All `Buffalo, New York` | Peeva's contact page identifies **640 Ellicott Street, Buffalo, NY 14203**. ([contact](https://peeva.co/contact/), [privacy](https://peeva.co/privacy/)) | **Verified single WNY organization anchor.** Safe to map Peeva at 640 Ellicott when an address-bearing organization record is available; do not infer that a generic Buffalo listing itself proves the worksite. |
| 13 | **Founders Software — 6** | All `Buffalo, New York` | The official careers page publishes **450 Corporate Parkway, Buffalo, NY 14226** in its contact/footer. ([careers](https://founderssoftware.com/careers/)) | **Verified single WNY organization anchor.** Use the employer-owned 450 Corporate Parkway address rather than third-party address claims. |
| 14 | **HeronAI — 6** | All `Buffalo, New York` | HeronAI's current first-party pages describe the company and its Buffalo/WNY story but expose no current street address on the pages checked. ([home](https://www.heronai.com/), [featured media](https://www.heronai.com/featured-media), [integrations](https://www.heronai.com/integrations)) | **Conflicting or insufficient evidence.** Keep these openings area/list-only until HeronAI publishes a current street address or the source listing provides one. |
| 15 | **General Mills — 5** | All `Buffalo, NY` | Current official career pages confirm a Buffalo cereal plant, flour mill, and grain elevator, but do not publish a current street address. An older official procurement document contains **250 Ganson Street**, but it is not sufficient current worksite evidence. ([current plant job](https://careers.generalmills.com/careers/jobs/39416?lang=en-us), [current manufacturing job](https://careers.generalmills.com/na/jobs/39125?lang=en-us), [older procurement document](https://www.generalmills.com/-/media/Project/GMI/corporate/corporate-master/Files/About-Us/Sourcing/Trading-Partners/855CopyOfPOFAQForTP.pdf?hash=3E5805180A15B0A3B26ED6F2A26EF666&rev=13ff523347c34e519e73c86a00690165)) | **Conflicting or insufficient evidence.** Keep the five openings at Buffalo/list level until a current first-party careers or facility page confirms the street address. |
| 16 | **FedEx / Federal Express Corporation — 3** | 2 at `3779 Lake Shore Road, Buffalo`; 1 at `299 Cayuga Road, Cheektowaga` | FedEx's own career search and job pages publish both worksite addresses, including a direct current job detail for **299 Cayuga Road, Cheektowaga, NY 14225** and current Buffalo package-handler results at **3779 Lake Shore Road, Buffalo, NY 14219**. ([Buffalo-area search](https://careers.fedex.com/career-areas/package-handler/jobs?filter%5Bbrand%5D%5B0%5D=Federal+Express+Corporation&location_name=Buffalo%2C+NY%2C+USA&location_type=2), [299 Cayuga job](https://careers.fedex.com/courier-non-dot-4/job/P25-345498-1), [3779 Lake Shore job](https://careers.fedex.com/operations-admin-ii/job/P25-222522-1)) | **Multiple WNY locations with listing-level proof.** These three openings are safe to place at two separate FedEx facilities; do not merge Cheektowaga and Buffalo into one employer point. |
| 17 | **Independent Health — 3** | All `15 Earhart Drive` | The repository's current job source names 15 Earhart Drive, but Independent Health's current first-party pages identify **511 Farber Lakes Drive, Buffalo** as a corporate/mail address and **250 Essjay Road, Williamsville** for its current member center and on-site job training. The current careers page does not tie the three listings to 15 Earhart. ([careers](https://www.independenthealth.com/about/careers), [current Workday job](https://ih.wd1.myworkdayjobs.com/en-US/IHA_Careers/job/Hybrid-Career/Customer-Service-Representative_R0012287), [corporate/member contact](https://www.independenthealth.com/enroll-now), [member locations](https://www.independenthealth.com/individuals-and-families/medicare/find-a-redshirt)) | **Conflicting or insufficient evidence.** Do not treat 15 Earhart as a verified Independent Health worksite without a current employer page or listing detail. Keep the three roles list/area-level, or reconcile them to 250 Essjay/511 Farber Lakes from the source owner. |
| 18 | **Planned Parenthood of Central & Western New York — 3** | One `340 Delaware Avenue, Buffalo`; one `60 E. Amherst Street, Buffalo`; one `750 Portage Road, Niagara Falls` | The current employer feed names all three places. Planned Parenthood's official Buffalo health-center page confirms **60 East Amherst Street, Buffalo, NY 14214**; the official affiliate page confirms service across Buffalo and Niagara Falls, and the official Niagara health-center URL identifies the Niagara Falls site at **750 Portage Road, NY 14301**. The 340 Delaware program-office address still needs direct employer-page confirmation. ([Buffalo health center](https://www.plannedparenthood.org/health-center/new-york/buffalo/14214/buffalo-health-center-3334-91040), [Niagara Falls health center](https://www.plannedparenthood.org/health-center/new-york/niagara-falls/14301/centro-de-salud-niagara-falls-2976-91040), [affiliate](https://www.plannedparenthood.org/planned-parenthood-central-western-new-york), [current employer job feed](https://recruiting.paylocity.com/recruiting/jobs/List/3291/Planned-Parenthood-of-Central-and-Western-New-York)) | **Multiple WNY locations.** Keep separate Buffalo and Niagara place identities; treat 340 Delaware as source-reported but not independently confirmed until PPCWNY publishes it. |

### Job interpretation

The largest apparent wins are not all safe one-pin additions. Moog, Roswell
Park, Seneca, M&T, Bonadio, and SUNY Erie have enough openings to matter, but
their own sources prove multiple WNY places. ACV, Rich, Northrop Grumman,
Centivo, ARCA, Peeva, and Founders Software provide useful organization anchors;
remote or multi-region roles still need their original coverage semantics.

## Highest-value event venue findings

These are current event records that presently resolve only to Buffalo or UB
area geometry. Counts are occurrences in the current event index, filtered on
2026-08-18. Existing exact map addresses such as Seneca One, Tri-Main, BNMC
Pocket Park, 701 Ellicott, and 955 Main are not counted as new findings here.

| Rank | Current venue text and records | First-party address finding | Classification and map consequence |
| --- | --- | --- | --- |
| 1 | **Central Library West Room, 1 Lafayette Square Buffalo — 15** | Buffalo & Erie County Public Library identifies **1 Lafayette Square, Buffalo, NY 14203**. ([directions](https://www.buffalolib.org/locations-hours/directions-central-library), [Central Library](https://www.buffalolibrary.org/locations-hours/central-downtown-buffalo)) | **Verified single address safe to map.** This is the highest event unlock: add a Central Library place identity at 1 Lafayette Square. |
| 2 | **The Exchange at Beverly Gray, 334 East Utica Street Buffalo — 5** | The Exchange publishes **334 East Utica Street, Buffalo, NY 14208**. ([about](https://www.theexchangeatbeverlygray.org/about-us), [home](https://www.theexchangeatbeverlygray.org/)) | **Verified single address safe to map.** The five current occurrences can share this venue identity. |
| 3 | **BNP at the Cobblestone, 79 Perry Street Suite 200 Buffalo — 4** | Buffalo Niagara Partnership's venue pages identify **79 Perry Street, Suite 200, Buffalo, NY 14203**. ([parking and entrance](https://www.thepartnership.org/parking-bnp-cobblestone/), [venue FAQ](https://www.thepartnership.org/bnp-the-cobblestone-faq/)) | **Verified single address safe to map.** Add one BNP at the Cobblestone place identity; preserve suite text in the accessible listing. |
| 4 | **West Side Bazaar, 1432 Niagara Street Buffalo — 4** | The official Erie County Business Hub event listing gives **1432 Niagara Street, Buffalo, NY 14213**; a City of Buffalo development report describes the same address as the West Side Bazaar event space. ([county event listing](https://www3.erie.gov/businesshub/call-action-community-business-events), [City development report](https://www.buffalony.gov/DocumentCenter/View/13170/OSP-DevelopmentReport-2023?bidId=)) | **Verified single address safe to map.** Government first-party sources agree on the venue address; keep the host/source attribution with the event record. |
| 5 | **Davis Hall atriums — 2** | UB identifies Davis Hall at **105 White Road, Buffalo, NY 14260-2500**; departmental pages provide Davis Hall room addresses and the North Campus context. ([UB Davis Hall](https://engineering.buffalo.edu/computer-science-engineering/information-for-faculty-and-staff/information-technology/it-policies/cse-lab-and-shared-system-use-policies.host.html/content/shared/engineering/school-wide-content/facilities-and-buildings/buildings/davis-hall.detail.html), [CSE contact](https://engineering.buffalo.edu/computer-science-engineering/about-us/contact-us.html), [EE contact](https://engineering.buffalo.edu/ee/about-us/contact-us.html)) | **Verified single building address safe to map.** Use a Davis Hall place identity at 105 White Road, not a departmental room as a separate venue unless the event source specifies one. |
| 6 | **The Powerhouse Buffalo — 1** | Venue text has no street address | The venue's official event page identifies **140 Lee Street, Buffalo, NY 14210**. ([official venue event page](https://powerhousebcp.com/venue/the-powerhouse-by-rich-entertainment-group/), [venue home](https://powerhousebcp.com/)) | **Verified single address safe to map.** Add 140 Lee Street as the venue identity for the current Powerhouse occurrence. |
| 7 | **Shea's Buffalo Theatre / Buffalo — 1** | Venue text has no street address | Shea's official plan-your-visit and theatre pages identify the theatre at **646 Main Street, Buffalo, NY 14202**. The 650 Main Street box office is adjacent and should not replace the theatre address. ([theatre page](https://www.sheas.org/buffalo-theatre/), [plan your visit](https://www.sheas.org/plan-your-visit-buffalo/)) | **Verified single address safe to map.** Use 646 Main for the theatre occurrence; preserve the theatre name, not the box-office address. |
| 8 | **Buffalo Convention Center — 1** | Venue text has no street address | The convention center's official directions page identifies **153 Franklin Street, Buffalo, NY 14202**. ([directions and parking](https://buffaloconvention.com/attend/directions-parking/), [contact](https://buffaloconvention.com/contact/)) | **Verified single address safe to map.** Add 153 Franklin Street as the venue identity. |
| 9 | **O'Brian Hall Room 5 — 1** | Room label and UB North Campus area | UB School of Law's official visit page gives **O'Brian Hall, 211 Mary Talbert Way, Buffalo, NY 14260** for GPS and the UB campus address page identifies the building. ([law directions](https://www.law.buffalo.edu/admissions/visit.plan-your-visit.html), [UB campus addresses](https://www.buffalo.edu/administrative-services/campus-mail/campus-addresses-and-zip-codes.html)) | **Verified single building address safe to map.** Use O'Brian Hall at 211 Mary Talbert Way; do not claim the room itself has an independently verified street point. |

### Event records that should remain area/list-level

- **Online — 21:** no physical address; keep list-only.
- **Founders Plaza, UB North Campus — 3:** the event text identifies a campus
  area rather than a source-owned street address for the plaza. UB's official
  map and campus pages place the plaza between buildings such as Capen and
  Baldy, with nearby addresses including **160 Founders Promenade (Capen)** and
  **205 Founders Promenade (Baldy)**. Keep the area placement until the event
  host identifies the exact building or entrance; do not choose one neighboring
  building as if it were the plaza. ([UB campus addresses](https://www.buffalo.edu/administrative-services/campus-mail/campus-addresses-and-zip-codes.html), [North Campus map](https://www.buffalo.edu/content/dam/www/administrative-services/facilities/Campus-Maps/North%20Campus%20Project%20Map.pdf), [UB Founders Plaza context](https://www.buffalo.edu/ubnow/stories/2018/02/international-eatery.html))
- **University at Buffalo — 3:** a generic host/venue label can refer to the
  North Campus, South Campus, downtown, or an online/hybrid room. Do not pin it
  to one campus centroid without event-specific source evidence.
- Event strings such as `Private / WNYVA pipeline`, `Different WNY sponsor
  locations`, `Website and community events`, and `Eventbrite / WNY` are
  explicitly region-wide or non-specific and should remain list-only.

## Recommended next location pass

The strongest address additions to validate against the current map registry,
in order of event impact, are **1 Lafayette Square**, **334 East Utica Street**,
**79 Perry Street**, **1432 Niagara Street**, and **105 White Road**. For jobs,
the first organization/place records worth reconciling are **1740 Wehrle Drive**
(Northrop Grumman Amherst Systems), **1 Fulton Street** (Seneca Buffalo Creek),
**665 Elm Street / 203 Park Club Lane / 100 College Parkway** (Roswell Park),
and the multi-campus Bonadio and SUNY Erie addresses above.

Do not make the map parser infer these addresses from an employer name or from a
city-only job location. The source-owned address should be stored with the
organization/place identity or with the listing when the source actually ties
the opening/event to that place. Recheck volatile careers and event pages before
any production update.

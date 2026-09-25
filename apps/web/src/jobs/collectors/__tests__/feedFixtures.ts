// Trimmed from live responses captured 2026-09-25. Descriptions are shortened;
// structure, URLs, IDs, titles, and dates are verbatim.

/** careers.northeastgrocery.com/services/rss/job/ — one feed for every brand. */
export const successFactorsRss = `<?xml version="1.0" encoding="UTF-8" ?><rss version='2.0' xmlns:atom='http://www.w3.org/2005/Atom'><channel><atom:link href='https://careers.northeastgrocery.com/feeds//?locale=en_US' rel='self' type='application/rss+xml' /><title>Northeast Grocery - Custom Search </title><link>https://careers.northeastgrocery.com/feeds//?locale=en_US</link><description>Custom RSS Feed for Northeast Grocery</description><lastBuildDate>Fri, 25 Sep 2026 13:59:37 GMT</lastBuildDate><language>en-us</language><image><url></url><title><![CDATA[Northeast Grocery - Custom Search ]]></title><link>https://careers.northeastgrocery.com/feeds//?locale=en_US</link></image><ttl>720</ttl> <item><title><![CDATA[Buffalo Area Pharmacist Floater (Depew, NY, US, 14043)]]></title><description><![CDATA[<p>Fill pharmacist shifts across Buffalo-area Tops stores.</p>]]></description><pubDate>Thu, 24 Sep 2026 7:00:00 GMT</pubDate><link>https://careers.northeastgrocery.com/Tops/job/Depew-Buffalo-Area-Pharmacist-Floater-NY-14043/1423609500/?feedId=null&amp;utm_source=J2WRSS&amp;utm_medium=rss&amp;utm_campaign=J2W_RSS</link><guid>https://careers.northeastgrocery.com/Tops/job/Depew-Buffalo-Area-Pharmacist-Floater-NY-14043/1423609500/?feedId=null&amp;utm_source=J2WRSS&amp;utm_medium=rss&amp;utm_campaign=J2W_RSS</guid></item><item><title><![CDATA[Now Hiring! Part-Time Cashiers Afternoon/Evening Shifts (W. Lebanon, NH, US, 03784)]]></title><description><![CDATA[<p>Price Chopper cashier.</p>]]></description><pubDate>Fri, 25 Sep 2026 7:00:00 GMT</pubDate><link>https://careers.northeastgrocery.com/PriceChopper/job/W_-Lebanon-Now-Hiring%21-Part-Time-Cashiers-AfternoonEvening-Shifts-NH-03784/1354066800/?feedId=null&amp;utm_source=J2WRSS&amp;utm_medium=rss&amp;utm_campaign=J2W_RSS</link><guid>https://careers.northeastgrocery.com/PriceChopper/job/W_-Lebanon-Now-Hiring%21-Part-Time-Cashiers-AfternoonEvening-Shifts-NH-03784/1354066800/?feedId=null&amp;utm_source=J2WRSS&amp;utm_medium=rss&amp;utm_campaign=J2W_RSS</guid></item><item><title><![CDATA[Pharmacist Manager (Auburn, NY, US, 13021)]]></title><description><![CDATA[<p>Lead the Auburn pharmacy.</p>]]></description><pubDate>Fri, 25 Sep 2026 7:00:00 GMT</pubDate><link>https://careers.northeastgrocery.com/Tops/job/Auburn-Pharmacist-Manager-NY-13021/1404667100/?feedId=null&amp;utm_source=J2WRSS&amp;utm_medium=rss&amp;utm_campaign=J2W_RSS</link><guid>https://careers.northeastgrocery.com/Tops/job/Auburn-Pharmacist-Manager-NY-13021/1404667100/?feedId=null&amp;utm_source=J2WRSS&amp;utm_medium=rss&amp;utm_campaign=J2W_RSS</guid></item></channel></rss>`;

/** careers.northeastgrocery.com/Tops/search/ — only the total label matters. */
export function successFactorsSearchPage(total: number): string {
  return `<!DOCTYPE html><html><body><div class="pagination-well"><span class="paginationLabel" aria-label="Results 1 – 25">Results <b>1 – 25</b> of <b>${total}</b></span></div></body></html>`;
}

/** careers.rich.com tile layout states its total differently. */
export const successFactorsTileSearchPage = `<!DOCTYPE html><html><body><span id="tile-search-results-label">Showing 1 to 25 of 152 Jobs</span></body></html>`;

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

/** www.ubjobs.buffalo.edu/postings/search — the heading carries the count. */
export function peopleAdminSearchPage(total: number): string {
  return `<!DOCTYPE html><html><body><h3 class="no-pad-bottom pad-left result-section " tabindex="-1">View Results
  <span class='smaller muted'>(${total}
    )</span></h3></body></html>`;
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

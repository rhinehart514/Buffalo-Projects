# Buffalo Jobs index: local distribution package

Status: production release complete; ready for Jacob's approval before any external message is sent.

## The ask

Ask a small number of Buffalo workforce organizations to review the free Buffalo Projects Jobs index and add it to an existing job-seeker resource page only if they find it useful. Do not ask for a generic backlink, paid placement, endorsement, data handoff, or exclusive relationship.

Primary page: https://buffaloprojects.com/guides/buffalo-jobs

Supporting pages:

- https://buffaloprojects.com/jobs
- https://buffaloprojects.com/methodology/jobs-and-events

Current factual description:

> Buffalo Projects maintains a free index of current Buffalo and Western New York openings. Every listing credits its source and sends the applicant to the source-owned application path. Buffalo Projects does not accept applications or sell ranking, and missing facts remain unknown.

Recheck the live opening and organization counts immediately before sending. Do not put counts in evergreen resource-page copy.

## First five review requests

| Priority | Organization | Why the request fits | Exact request path | Public contact route |
| --- | --- | --- | --- | --- |
| 1 | Workforce Buffalo | Its job-seeker service explicitly provides job-search assistance and referrals. | Ask the Downtown Career Center team to review the index as an optional job-search resource. | https://www.workforcebuffalo.org/contact-us |
| 2 | SUNY Erie Career Services | Its public Career Services page maintains a "Who's Hiring?" list of job-search websites. | Ask Career Services to review Buffalo Projects for that existing list. | careerservices@ecc.edu |
| 3 | TechBuffalo | Its Job Opportunities page already routes people to partner job boards. | Ask the team to review the index as a broad WNY supplement, particularly for local technology roles. | https://www.techbuffalo.org/help/ |
| 4 | University at Buffalo Career Design Center | Its Jobs and Internships guide curates places where students can find opportunities. | Ask the center to review the index as an off-campus local-search resource. | https://www.buffalo.edu/career/about/contact-us.html |
| 5 | Employ Buffalo Niagara | It connects employers, education, government, nonprofits, and job seekers around local career pathways. | Ask the coalition team to review and circulate the index for feedback before considering a resource link. | https://www.thepartnership.org/talent/ |

Second wave, only after the first five produce useful feedback: Buffalo State CAPE, Buffalo EOC Career Services, the City of Buffalo Workforce Buffalo resource-page owner, the New York State Buffalo Career Center, and 43North's talent team. Do not contact an organization merely because Buffalo Projects indexes one of its openings.

## Base message

Subject: Free, source-attributed Buffalo jobs index for your resource page

Hi [name/team],

I run Buffalo Projects, a free public-benefit project that helps people find useful local information and act on it.

We now maintain a source-attributed index of current Buffalo and Western New York openings: https://buffaloprojects.com/guides/buffalo-jobs

Each listing shows what the published source actually provides, keeps missing facts unknown, and sends the person to the source-owned application. Buffalo Projects does not accept applications or sell ranking.

Because your [specific page/program] already helps people find work, would you review the index? If it is genuinely useful to the people you serve, I would appreciate your considering it for that resource page. No endorsement or reciprocal link is expected. Corrections and source feedback are equally useful.

The collection method and boundaries are here: https://buffaloprojects.com/methodology/jobs-and-events

Thank you,
Jacob Rhinehart
Buffalo Projects

## Recipient-specific sentence

- Workforce Buffalo: “Your Career Center already helps people with career exploration and job-search assistance, so I am asking for a practical review from the people closest to that work.”
- SUNY Erie: “Your Career Services page already maintains a public ‘Who’s Hiring?’ resource list, which is the specific place I hope you will evaluate this for.”
- TechBuffalo: “Your Job Opportunities page already helps local talent compare partner job boards; Buffalo Projects may be useful as a broader source-attributed WNY supplement.”
- University at Buffalo: “Your Jobs and Internships guide already teaches students where to find opportunities; this is intended as one additional off-campus local source.”
- Employ Buffalo Niagara: “Because your coalition works across employers and workforce partners, feedback on coverage gaps would be as valuable as any link.”

## Approval and sending rule

Jacob approves the exact recipients and message before sending. Send individually, never as a bulk sequence. Record the date, recipient, response, correction request, and resulting link. Stop after five requests and use the responses to decide whether a second wave is warranted.

## Measurement

Use Google Search Console for impressions, clicks, indexed pages, and queries. Use consented public analytics for visits and outbound source clicks. Review at 7, 30, and 90 days after the production release. Report links earned separately from messages sent; a sent request is not reach.

Baseline observed on August 18, 2026:

- Search Console domain property: `buffaloprojects.com`
- Sitemap: `https://buffaloprojects.com/sitemap.xml`
- Sitemap state: Success; last read August 17; 741 discovered pages
- Search performance shown for August 9–16: 157 impressions, 1 click, 0.6% click-through rate, and average position 9.2

This baseline predates the programmatic collection-page release. Do not attribute historical impressions to the new system.

## Production release evidence

Released August 18, 2026 through Vercel production deployment `dpl_DS31jwazJj5MueoVg9dukaDtcygk`.

- `https://buffaloprojects.com` resolves to the Ready production deployment.
- The live sitemap contains 742 URLs, including the Buffalo jobs guide and manufacturing collection.
- The jobs guide declares its own canonical URL, permits indexing, and is in Google's priority crawl queue.
- The manufacturing collection declares its own canonical URL, permits indexing, was already indexed by Google, and was resubmitted after the release.
- Search Console continues to associate both pages with `https://buffaloprojects.com/sitemap.xml`.

Indexing requests accelerate discovery but do not guarantee ranking, impressions, or clicks. Keep the 7-, 30-, and 90-day reviews tied to observed Search Console and consented analytics data.

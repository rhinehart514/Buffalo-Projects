# Internships API

Free, keyless matching between students and Buffalo and Western New York internships. It reads the same published snapshot as the [Jobs board](https://buffaloprojects.com/jobs) and the [Jobs MCP](jobs-mcp.md).

Decision record: October 22, 2026. Direction: focus the API on matching students to internships. People care about their data and do not want to log projects, so matching cannot depend on a stored profile or logged work.

## How it works

**A student describes themselves with fixed options only.** School year, skill tags from the shared vocabulary the jobs board already tags postings with, fields (board sectors) and acceptable work modes. Unknown keys are rejected and every value must be one of the offered options, so a request has no place for a name, school, contact detail, resume or free text.

**Nothing is stored.** The profile travels in a `POST` body (not the URL, so it stays out of access logs), is read once to rank openings, and is dropped. Responses are `Cache-Control: no-store`. There is no account, key, cookie or saved profile.

**Internships are read from the posting itself.** Sources tag every posting with `opportunityKind: "job"` (a per-source default), so that field cannot find internships. An opening is an internship when its title says intern, internship or co-op (not "internal" or "international"), its hiring system's employment type is internship, or Jev classified its seniority as intern past the confidence gate. Early career is the second track: an entry-level title ("entry level", "new grad") or an entry-level classification, no stated requirement past two years of experience, and not a classified role that needs no degree (those stay on the jobs board). A senior, lead, mid or executive classification rules an opening out whatever its title says. Each result says which signal it rests on (`basis` and `evidence`).

**Matching is points with reasons.** Every opening in the student's tracks is returned, so a student with no skills picked still sees everything that exists. Picked skills the posting requires, prefers or mentions add 3, 2 or 1; a picked field adds 2; the preferred track adds 1. Ties go to the soonest stated deadline. Each match lists the skills it rests on with the posting's own quote, and the required or preferred skills the student did not pick. Openings that do not state a work mode are kept when a student filters by mode.

**Study areas make it specific.** Each opening is sorted by the work itself into one of seven areas: software, data and IT; health, science and research; engineering and manufacturing; business, finance and operations; education, law and community; design, media and communications; hospitality and food. The area comes from the posting's O*NET occupation when one is coded, otherwise from words in the title, so a tax internship at a hospitality company is a business internship. Openings that match neither stay in the full list without an area.

**Tracks default from school year.** Freshman to junior see internships. Seniors and graduate students see internships first, then early career. Recent graduates see early career first, then internships.

This ranks openings for a student. It never ranks students, applies, contacts an employer or confirms eligibility.

## Endpoints

### `GET /api/internships`

Open list of internships and early-career openings, newest first, with cursor paging. Filters: `track` (`internship`, `early-career`), `area` (a study area slug), `sector`, `workMode` (`onsite`, `hybrid`, `remote`), `skill`, `limit` (1–50), `cursor`. Each item has `track`, `basis`, `evidence`, `area` and the full public `job` record (`/schemas/job.json`). `coverage` reports the snapshot time and the internship and early-career counts.

### `POST /api/internships/match`

```json
{
  "year": "junior",
  "skills": ["python", "excel"],
  "fields": ["technology", "finance_insurance"],
  "workModes": ["onsite", "hybrid"],
  "limit": 10
}
```

Only `year` is required. `tracks` overrides the default; `areas` keeps only the study areas picked. The response has `tracks`, `matches` (each with `opportunity`, `score`, `why.skills`, `why.field`, `missing` and `job`), `coverage` and `guidance` (`profileStored: false`). Errors are `400` for an invalid profile, `413` past 8 KB.

### `GET /api/internships/match`

The options a client can offer: years, tracks, fields, study areas, work modes and every skill tag with its label.

Both endpoints allow cross-origin browser calls; neither reads cookies or identity.

### MCP: `match_internships`

The same match as an MCP tool on `/api/jobs/mcp` and `/mcp`, with the same input and the job records narrowed to the agent shape `search_jobs` returns.

## Company offers (supply)

Companies can offer an internship directly at `/internships/offer`, with no account.

- `POST /api/internships/offers` takes the company, its https site, the role, study area, school years, season and year, pay (paid, stipend or unpaid, plus optional detail), work mode, location, a short summary, an optional https posting link and apply-by date, a contact name and work email, and a consent box. Same-origin only, a hidden honeypot field, 10 offers an hour per address, 8 KB max.
- Offers are stored as `pending` in the server-owned `internshipOffers` collection. Nothing is public until a person approves it in the admin dashboard's Internship offers tab (`GET`/`POST /api/admin/internship-offers`).
- `GET /api/internships/offers` lists approved offers whose apply-by date has not passed. The contact name and email are never published; they are only for the review.
- Approved offers appear first in their study area's page, marked as offered directly.

## Student pages

- `/internships`: the hub. One section per study area with live counts, a matcher that posts the student's picks to `/api/internships/match` (nothing stored, no text fields), and the company call to action.
- `/internships/{area}`: internships (direct offers first, then postings) and first jobs for one study area, with an empty state that asks companies to offer one.

## Known limits

- Supply is thin. The October 21 snapshot has 11 internships and 46 early-career openings among 1,752 postings. More internship sources matter more than better matching.
- Skills come from postings' skill facts; many postings have none, so most internship ranking today rests on track and field.
- No timing: "Summer 2027" in a title is not parsed into availability yet.
- `opportunityKind=internship` on `/api/jobs` still returns nothing; fixing it belongs in the refresh pipeline.
- Saved profiles, alerts and school career-office feeds are not built. Each would need its own consent and storage decision.
- Company offers are checked by a person, not by email verification. Approved offers stay up until their apply-by date, or indefinitely without one; decline one in the admin tab to take it down.

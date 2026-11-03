# Profiles, rethought

Status: built in the working tree on November 1, 2026, not committed, merged or deployed. Glossary: [`apps/web/src/record/CONTEXT.md`](../../apps/web/src/record/CONTEXT.md).

## The finding

A profile on Buffalo Projects was a page of information about a thing. Nothing on it said how old the information was, who stood behind it, or what to do next.

What we observed on November 1, 2026:

|               | Observed                                                                                                                                                                                                                    |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| People        | One public person page exists (the founder's). Its header was "24 updates", an empty "Proof" heading and a link box.                                                                                                        |
| Organizations | About 105 pages, all built from public job and event sources. Kaleida's was 68,446px tall, M&T Bank's 31,670px: every role in one flat list, repeats included.                                                              |
| Freshness     | Organizations said "Checked Oct 29" once. People hid their age: the code suppressed "Shipped X ago" after 120 days, "so the record never argues against shipping."                                                          |
| Network       | Hiring organizations and event hosts barely overlap: 3 of 63 hiring organizations also host events by name (Oct 14 snapshot). People connect to organizations only through consented credits and vouches, which are scarce. |
| Direction     | The directories and calls to action speak to owners ("Help people find what you offer") more than to someone deciding whether to engage.                                                                                    |

Inferences, not observations: visitors cannot tell whether a page is current; owners have no view of how their page reads; a returning visitor has no way to see what changed.

## Why a profile should exist

Five jobs, each with a person doing it:

- **A visitor to a person** asks: is this real, current, and worth a message? What would I say?
- **A visitor to an organization** asks: are they hiring, hosting or asking for help now? Are they decent to deal with?
- **A person who owns a profile** wants to look credible without a chore, and to be found by organizations that need what they make.
- **An organization** wants the right people to reach the right opportunity, and to look alive without anyone maintaining a page.
- **A returning visitor** asks: what changed since I looked?

A profile earns its place when it answers those without being asked.

## Approaches explored

1. **Now first.** The page leads with one true sentence of what is happening now, with its age and its evidence. Cheapest to keep honest, because it is computed.
2. **Evidence ledger.** The page is a dated log of what happened. Good for "what changed", bad as a whole page: one person's pushes are noise to a stranger.
3. **Pair view.** You open a relationship, not an entity: you and Kaleida, what you hold against what they ask. Strongest for "why engage", but it needs the viewer's identity and keys. Deferred.
4. **Open doors.** The profile is the one thing you need or offer right now. A person's project ask and an organization's brief already exist. Folded into approach 1.
5. **Neighborhood graph.** Spatial navigation across people, organizations, events. Rejected for now: the edges that exist would fill a graph of almost nothing.
6. **Agent-first record.** The page is a view of a record agents read. The JSON and network MCP already exist; there is no MCP tool for people. Deferred.

## The direction: current by default

One grammar for both kinds of page. Every statement carries its age and says who stands behind it. People and organizations keep different shapes and verbs.

|                       | Person                                                                | Organization                                                             |
| --------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Mark                  | Round photo                                                           | Square monogram                                                          |
| Verbs                 | Building, looking for                                                 | Hiring, hosting, looking for builders or volunteers                      |
| What stands behind it | Vouched for by (people), credited by (organizations)                  | Managed by its team, or built from public listings and not yet confirmed |
| Freshness             | Last public activity, at every age; "may be out of date" past 90 days | Read time, plus what opened and closed in the last week                  |
| Returning visitor     | "Since you were here"                                                 | "Since you were here"                                                    |

Rules this follows:

1. One sentence of what is true now, computed from evidence. Never typed filler.
2. Age is always shown. The old code suppressed it; this reverses that on purpose.
3. Absence is stated, not styled. No empty "Proof" heading; "Self-reported so far" when no one else has confirmed.
4. Relationships appear only when both sides agreed to show them, or a public source states them. No inferred ties, no ranking of people.
5. A page maintains itself from what Buffalo Projects already reads. The owner is told only what would change how the page reads.

## Journeys

**A first look at a person.** Before: name, two tag chips, "1 project · 4 updates · 1 vouch", a box of links, then proof, with the work below the fold. After, in the first screen: "Building PuckTracker. Built real-time shot heatmaps running on the rink iPad during live games. Looking for a hockey-ops mentor to pressure-test the heatmap model. Last public activity: Shipped PuckTracker, today. 4 public updates in all. Vouched for by Jordan Reyes (Club hockey captain)." Then the work, then the proof.

**Investigating an organization.** Before: a hero, then every role in one list. After, for M&T Bank on the local data: "Hiring for 238 roles. 34 opened and 37 closed in the week to Oct 23. 99% state pay; other Buffalo employers, 82%. Postings stay up a median of 7 days." Then "Built from public listings. M&T Bank has not confirmed this page yet. Read Oct 23, 8 days ago." Roles are grouped by title, new ones first, ten shown, the rest behind one disclosure. Every opening still has its own link. The page went from 31,670px live to 2,637px.

**Updating your own page.** Before: nothing said how the page read. After, on your profile: "How visitors read your page. Your public projects were last updated 7 weeks ago." Projects that have gone quiet are named with one link to log an update. When nothing needs attention it says so and lists no chores.

**Coming back.** A visitor who returns sees "Since you were here on Oct 20" with what opened, closed or shipped since. It lives in that browser's localStorage. Buffalo Projects does not learn who looked.

## What changed in the product

- **Shared layer**, `src/record/`: freshness, person pulse, "since you were here", owner page reads. Pure functions with tests.
- **Organization page**: first-screen pulse, provenance line, grouped roles, benchmarks moved after the roles, a square mark, sentence-case kind line in place of the uppercase eyebrow, the claim prompt reworded to "Is this X?". Job opens and closes come from the job history; new roles from the first-seen ledger.
- **Person page**: the pulse replaces the counts line; links became one row; work comes before proof; the empty "Proof" heading is gone; a breadcrumb back to the directory.
- **Navigation**: a Builders / Organizations switch on both directories, Organizations added to the footer, which had no link to it.
- **Owner side**: "How visitors read your page" on `/app/profile`.

## Evidence and what is unproven

- Typecheck and lint pass on every file touched, and 1,942 tests across `app`, `src/record`, `src/organizations`, `src/components` and `src/changes` pass. The UI drift ratchet and knip report only findings that were already there. axe (WCAG 2.2 AA) found 0 violations on the person page, the organization page, both directories at 1280px, and the person and organization pages at 375px.
- Seen in a browser against the local emulator: the person page, the organization page at 1280 and 375px, both directories, a stewarded organization, and the owner panel. Not seen: production data after this change, a screen reader, a real touch device.
- No visitor has used any of this. Whether "Last public activity" reads as honest or as a verdict is a question for people, not for tests.
- Organization change counts are only as current as the deployed job history. The checked-in copy ends October 23.
- "Looking for" appears only when a project has an ask. Most will not.
- A "may be out of date" label on a person is a product decision. It tells the truth and can sting.

## Decisions for Jacob

1. **Staleness.** The old page hid age after 120 days; this shows it. Keep it?
2. **Third-party wording.** Unconfirmed organization pages now say "has not confirmed this page yet." It is accurate and visible on a company's name.
3. **Labels.** The directory says Builders; the footer and page agree. Say People instead?
4. **Themes.** Person pages still render in the dark profile themes while organization pages are light. Left alone because themes are an owner choice.
5. **The organization directory** still pitches to owners. Splitting "find an organization" from "run one" is the next IA change.

## Next moves

1. Put the pulse in front of five real visitors with a sent link and watch the first ten seconds.
2. Surface the existing project asks and organization briefs in one place, so "looking for" has supply.
3. The first pair-view slice: a signed-in builder looking at an organization sees roles that quote skills they have shown. The matching code exists in `BuffaloHasThis`.
4. A people tool on the network MCP, so agents can answer who in Buffalo does something, with the same freshness and provenance.

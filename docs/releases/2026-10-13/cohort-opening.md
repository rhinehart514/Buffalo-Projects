# October 13 cohort opening

The first Buffalo Projects cohorts open on Tuesday, October 13, 2026. Monday, October 12 is the go/no-go day. This page covers only what has to happen for that date: the business moves, the product focus, and the decisions that are still open.

Written September 23, 2026. Facts come from the repo: `docs/cohort-integration.md`, `docs/releases/2026-09-09/production-readiness.md`, and the public copy in `apps/web/src/incubator/openCohort.ts` and `apps/web/src/map/{CohortsIntroduction,MapIntroduction}.tsx`.

## What we have told the public

- The first cohorts start October 13, 2026.
- Open houses at 469 Franklin begin in late September. Dates and times are still "to be announced."
- Registrants get details by email on September 29.
- Cohorts are free. Meeting time is "not confirmed." Groups on other days are "being planned."
- Cohorts meet at 469 Franklin, an independently operated makerspace. The venue is confirmed. Public copy keeps calling it independent and doesn't describe how closely the two are tied.

Every item above is a promise with a date on it. Nothing below should break one of them.

## Where things stand

| Area | State |
| --- | --- |
| Cohort product (groups, sessions, invitations, join requests, private work, Map and calendar) | Deployed September 10 |
| Direct signup on the Map introduction | Live. It no longer sends a confirmation email |
| Production email (Resend, `hello@mail.buffaloprojects.com`) | Verified September 9 |
| September 29 details email | **Not written or scheduled** |
| Open-house dates and times | **Not decided** |
| 469 Franklin | Venue confirmed. The stale "awaiting operator confirmation" status and the "date not confirmed" lines for AI tools were fixed on September 23 and need a deploy |
| `/cohorts/october-13` and the essay at `/cohorts/october-13/why` | Live. The page's "Up next · Learn more" link leads to the essay, and the essay ends at Join |
| Production groups, sessions, and conveners | **Not created** |
| Assigning registrants to groups and sending invitations | **Not done.** No invitation sends email automatically |
| Full remote CI green | Not confirmed in the September 9 release notes |

## Business moves

These come in order. The first two block everything after them.

1. **Set the first-group format.** The venue is settled. Agree on the room, the slot, and the capacity with 469 Franklin. Decide how many groups open on October 13 (one startup group and one business-leader group is the smallest honest version), the meeting time, the session length, and the number of weeks. Each group needs a named convener.
2. **Pick the open-house dates.** The open houses are the main move for filling the room. People see the space and meet the conveners before they commit. Two short dates before October 13 are enough, for example one weekday evening and one weekend daytime. Put them on the Events/Map calendar so the September 29 email can link to them.
3. **Send the September 29 email.** It goes to every consented registrant and includes the open-house dates, the October 13 time and place, what the first session is for, and a single action: accept an invitation, or say that Tuesday doesn't work. The "other days" answer builds the waitlist for the second wave.
4. **Fill the room on purpose.** Use `gtm/local-events-directory.csv` to show up at 3–5 relevant Buffalo events between now and October 13. The goal is a few people who will actually attend, not reach. Ask each partner organization for one introduction to a likely participant.
5. **Line up affiliated organizations.** One or two organizations with publishing authority can affiliate with a group. This gives the group credibility on their page and ours without giving them roster access.
6. **Plan the first session so people come back.** Each person brings one ask, one piece of progress, or one decision. It ends with every participant saving a private next step. People return in week two because of that next step, not because of the launch.

## Product focus

**Rule until October 14: no new features.** Everything in this section is setup, copy, or reliability work on code that is already shipped.

Must do before October 12:

- **Have 469 Franklin accept the operator relationship** in `/manage/spaces` from its own manager account, then approve the cohort's Space request. Until then, public sessions won't show the venue.
- **Create the production cohorts** in admin: the groups, the conveners and facilitators, and the first session with location and agenda. Publish the October 13 session so it shows up on the Map, in event inspectors, and in the ICS feed.
- **Walk the invitation flow in production** with a real test address, from interest placement through invitation, acceptance, Home showing the group and the next session, and then removal of the test record.
- **Make a written plan for invitation delivery.** Invitations don't send email, so decide who sends the links and how (a manual Resend batch or personal emails), and track who has accepted.
- **Update public copy on each date.** After September 29: "details sent." After the open-house dates are set: show the real dates. On October 13: change "start October 13" to "open now" and point to join requests for the next groups. The strings live in `openCohort.ts`, `CohortsIntroduction.tsx`, and `MapIntroduction.tsx`.
- **Get CI green** and run the release smoke checks against production at least 48 hours before October 13.
- **Test the session-day screens on a phone** at 360px: the participant view, contribution sharing, and saving a private next step. That's the device people will have in the room.

Explicitly deferred:

- Automatic matching of registrants to groups
- A public evidence-of-work model
- Any change to the Jobs or Discovery MCP surfaces that isn't a fix

## October 12 go/no-go

All of these have to be true to go ahead on October 13:

- [ ] 469 Franklin has accepted the operator relationship, and the October 13 session shows the venue publicly
- [ ] Every opening group has a convener, and the first session is published
- [ ] Invitations are sent. The number of accepted participants is recorded per group
- [ ] Production smoke checks and CI pass on the deployed commit
- [ ] Copy for the "open now" state is ready to ship on the morning of October 13
- [ ] Someone owns the door, the Wi-Fi, and the sign-in on the day

The venue is confirmed, so the date doesn't depend on anyone outside the team. If a checklist item slips, fix it or cut scope (for example, open one group instead of two). Don't move the date.

## What success looks like

Track these per group. No targets are set yet; see the decisions below.

1. Registrants who were sent an invitation
2. Invitations accepted
3. People who attended session 1 on October 13
4. People who saved a private next step in session 1
5. People who returned for session 2. **This is the number that matters.**
6. "Other days" responses, which size the second wave

## Decisions for Jacob

- Number of groups, meeting time, and length of the first run
- Open-house dates
- Who convenes each group
- Attendance and return targets for session 1 and session 2
- Who sends invitations, and from which address

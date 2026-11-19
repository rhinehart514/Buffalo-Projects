# Waitlist

The line for the profiles and organizations beta. A person joins with their email and nothing else, can say what they are making, and waits until the owner lets them in by hand. While they wait, every part of the profile shows where they stand in line; jobs, events and their account settings stay open. Being let in is what opens their profile.

## Language

**Waitlist entry**:
One verified address in the line, `waitlistEntries/{sha256("waitlist:" + email)}`. It holds the address (lowercased), the account's uid once they signed in, when they joined, where they came from (`source`), what they said they are making, the organization they are with, when they first put a project on their waiting profile, and when they were let in or left.
_Avoid_: signup, application, request, lead

**Source**:
Where the person came from: `film`, `shared-link` or `direct` when they join, `early-access` or `existing-account` for entries written for people who were here before the waitlist opened.

**Prior**:
Having an account or an early-access request from before the waitlist opened (`WAITLIST_OPENED_AT`, else `DEFAULT_WAITLIST_OPENED_AT` in `rules.ts`). Prior people are first in line, in the order they first arrived. Recognised when they join (`recognizePrior`) and written for everyone at once by `planPriorEntries` + `seedPriorEntries`, which the owner runs by hand.
_Avoid_: VIP, priority, early adopter

**Place**:
A waiting person's position in the line, 1 being next: prior people first by when they arrived, then everyone else by when they joined (`compareEntries`). Counted only among entries not let in and not removed. Shown only to that person and to the owner.
_Avoid_: rank, position on a leaderboard

**Admit**:
The owner letting one or several people in (`admitEntries`), from the admin view. Never automatic, never on a schedule, never because someone put a project up. Undoing it (`undoAdmissions`) returns the person to their old place. A verified email with an admitted entry passes the beta gate (`domain/profilesBeta.ts`); the env lists still let people in on their own.
_Avoid_: invite, approve, accept, unlock

**Remove**:
A person taking themselves out of the line (`leaveWaitlist`). What they said they are making is cleared; the address and times stay so the owner sees they left. Joining again puts them at the end (or the front, if prior). Someone already let in is not in the line and cannot leave it. Deleting the account deletes the entry.
_Avoid_: unsubscribe, cancel

**What they're making**:
A link (site, GitHub, shop, video), a sentence, or both; or "Nothing yet. I want to start." (`startingFresh`), which cannot come with either. Optional. `checkMaking` cleans it.

**Has a project**:
The person put a project on their waiting profile (`projectAt`, set once by `markWaitlistProject`). It is what the owner admits on. It never admits anyone.

## Boundaries

- Only `store.ts` reads or writes `waitlistEntries` (`scripts/check-architecture-boundaries.mjs`); account deletion removes it by uid (`builders/deletion.ts`). Firestore rules deny clients: every read and write goes through the routes.
- Every personal route needs a verified email. The line is keyed by address, and admission trusts only a verified one.
- No public ranking, no names, no invented counts. `/api/waitlist/count` returns the real number waiting, or null below 25.
- The two notices in `notices.ts` (`onJoined`, `onAdmitted`) email a confirmation (with a signed leave link to `/beta/leave/<token>`, `emailsLeave.ts`) and "you're in" (once per person, claimed in `noticeAdmittedAt`), only when `WAITLIST_EMAILS=1`.
- The owner brings in people who were here before the waitlist opened from the admin Waitlist tab (`/api/admin/waitlist/prior`: a preview first, a write only on confirm).
- Place is computed from one read of the whole collection. Fine for thousands; switch to a count query before the line is much larger.

## For other code

- Admission: `GET /api/account/beta` returns `{ admitted, waiting, place }`. The workspace layout reads it; `waiting` means the person is in line and sees their waiting profile.
- Joining from the email door: intent `{ kind: "waitlist", payload: { source } }`, finished by `doorIntent.ts`.
- When a person on the waitlist adds a project, call `markWaitlistProject(uid)`. It never throws.

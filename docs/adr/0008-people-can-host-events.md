# People can host events; their events are reviewed before going live

ADR 0005 and 0006 let an Organization's Team post events. Most people who run builder nights aren't an Organization: one person with a room and a list. Jacob decided on November 18, 2026 that a signed-in person can host an event too, and that a person's event is a request someone reviews at the end of the day. It goes live only when it's approved.

## How it works

- **Entry.** Anyone can open `/events/host` from the events page. A signed-out person gets the email door; a signed-in person fills in the event composer (name, what happens, hosted by, day, time, place, and either a spot in the lineup on the event's own page or a link out). It isn't behind the profiles beta.
- **The request is an Inbox message.** It joins the existing review queue (`inbox/`, admin Inbox tab) as a `person` route holding one drafted event. The Inbox already publishes nothing until an admin approves one event, and it writes the approved record with Events' own writer, so there's one queue and one publication path. Requests are limited per account (`api.event-host-request`).
- **Before approval nothing is public:** no record in the index, no page, no feed, no lineup. The person sees it on `/events/host` as "Waiting for review today".
- **On approval** the event is published with "Hosted by <the person's name>", in their words. Its id is `hosted-<hex>`. If it takes a lineup, that person, and only that person, gets the host controls (reorder, remove, Next, the stage screen). Their uid stays in the Inbox message and never reaches the published record.
- **Declining** is a quiet notice: the request shows "Not listed" with the reviewer's reason on `/events/host`. No email is sent.

## Boundaries

- A person can't host as an Organization. An event under an Organization's name still goes through that Organization's Team (ADR 0005, 0006), and the review declines a person's request that speaks for one.
- Approved Inbox events reach the index on the next events refresh (`scripts/refresh-events.ts` reads admin event records), not instantly as a Team's event does at read time.

Accepted November 18, 2026.

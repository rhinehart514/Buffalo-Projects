# Home

The signed-in person's own side of their Record: what they have made, who it has reached, and what in Buffalo it could go to. Home stores nothing. It composes what the Grid, Exchanges, Teams, Wants, Papers, Doors, Jobs and Events already hold, and every word on it comes from one of them.

## Language

**Home**:
The pages a signed-in person works from: Projects, one project, People, Calls and Team. The owner's view of their own Record.
_Avoid_: Dashboard, workspace, profile (the public page is the Record), the Grid (the import behind it)

**Imported project**:
One thing a person has made, as its source reports it: a GitHub repository the Grid read, or an address the person added. It is evidence for a Project, never the Project itself: nobody writes it, and each read replaces it.
_Avoid_: Project (alone, wherever the Work context's Project could be meant), repo, row

**Linked project**:
An Imported project added by its address, not read from GitHub.
_Avoid_: Bookmark, link (alone; a link is what gets sent)

**Sharing level**:
How far one Imported project is let out, narrowest first: private, team, link, public. Each level includes the ones before it.
_Avoid_: Visibility, permission, published

**Send**:
Giving one person their own link to an Imported project. It is the share kind of Exchange.
_Avoid_: Share (that is the Sharing level), invite

**Open**:
One time a person a project was sent to looked at it. Counted per person, per day.
_Avoid_: View, visit, impression

**Person**:
Someone an Exchange exists with: sent a project, asked a question, or signed an agreement. People is the list of them.
_Avoid_: Contact, lead, connection, follower

**Call**:
Something in Buffalo a project or a person could go to: an open role, an event coming up, or a Door. Read from its source and never written by Home.
_Avoid_: Opportunity, listing, match

**Fit**:
A Call set beside one Imported project, with how many of the requirements the posting states the person's work shows.
_Avoid_: Match score, recommendation

**Going with**:
The person saying they will bring a named project to an event. It is the application kind of Exchange, the same as "I applied" to a role.
_Avoid_: RSVP, registration (the host owns those)

**Track**:
One Imported project's line through time on Projects: what happened to it on each day, two weeks back and two weeks ahead.
_Avoid_: Timeline, feed, lane

**Own work**:
What the owner did on an Imported project, as its source reports it: commits by day, and production deploys. Shown on a Track beside what other people did.
_Avoid_: Activity, contribution graph, streak

**Site check**:
The nightly read of an Imported project's live address and what it answered.
_Avoid_: Uptime, health, monitor

**Result**:
What one check said about one Imported project the last time it ran, and how old that is.
_Avoid_: Score, grade, report

**Needs you**:
Something only the owner can settle: a site that stopped answering, deploys failing in a row, a question waiting on them.
_Avoid_: Alert, notification, task

**Looking for**:
What the person says they want now, in their own choice of words. Owned by Wants; Home asks and shows it.
_Avoid_: Goal, intent, status

## Boundaries

- Home has no storage and no route of its own. A new fact belongs to the context that owns its evidence; Home only projects it (`tableModel.ts`).
- An Imported project is not the Work context's Project. Home never reads a private WorkEntry.
- Nothing on a Track is inferred. A mark exists because a source reported it on that day.
- Fits and Calls are shown only as far as their source states them.

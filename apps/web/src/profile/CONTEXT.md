# Profile

One person's place on Buffalo Projects. It starts from the person: what they are after (Wants), what they have done (Background) and what they are making, which may be only an idea. Then it shows what they have made, who it has reached, what in Buffalo it could go to, and what they chose to show. The person works from all of it; anyone else sees only what was let out. A Profile stores nothing of its own. It composes what the Grid, Exchanges, Teams, Wants, Papers, Calls and Work already hold, and every word on it comes from one of them.

## Language

**Profile**:
The pages a signed-in person works from (Projects, one project, Team, Settings), together with the controls over what others see. One thing, with one owner. Home is one place with four views of the same days: This week (the default, where events sit on their day), by project (Projects), by Person (People) and Jobs (roles that fit your projects). A Call is still the record underneath (an event, a role, or a public buyer's rule), but people never see the word: events open on the week, roles on Jobs, and rules as "Selling to government" on a project. The view is in the address (`/app?view=people`; the bare `/app` is This week).
_Avoid_: Home, dashboard, workspace, owner page, account (that is the sign-in)

**Public page**:
What someone else opens of a Profile: only what its owner let out. It is a Record.
_Avoid_: Public profile (as a second thing), listing, card

**Project**:
One thing a person is making. It is the Work context's record, which an Imported project gets the first time it is added to the Grid or anything is sent or asked about it. A Profile shows a Project and its evidence as one row.
_Avoid_: Repo, row, item

**Imported project**:
One thing a person has made, as its source reports it: a GitHub repository the Grid read, or an address the person added. It is the evidence behind a Project, never the Project itself: nobody writes it, and each read replaces it. It points to its Project by the Project's stored id.
_Avoid_: Project (alone, when the evidence is meant), repo, row

**Linked project**:
An Imported project the person added themselves, not read from GitHub: by its address, or by its name alone (an idea with no address yet, or a shop whose page can't be read). With no page, the person's own words are its only source.
_Avoid_: Bookmark, link (alone; a link is what gets sent)

**Idea**:
A Linked project with no address: something a person wants to make, in one line of their own. It is sent, shared and shown like anything else they make.
_Avoid_: Draft, concept, pitch

**Sharing level**:
How far one Imported project is let out, narrowest first: private, team, link, public. Each level includes the ones before it.
_Avoid_: Visibility, permission, published

**Send**:
Giving one person their own link to an Imported project. It is the share kind of Exchange.
_Avoid_: Share (that is the Sharing level), invite

**Track**:
One line through time on Projects, two weeks back and two weeks ahead. By project it is an Imported project's line: what happened to it on each day. By Person it is the projects that person opened, each on the day they opened it, with a question of theirs waiting on the owner shown on today. By Call it is the project sent or applied on the day it was noted, and an event's cover on the day it happens. Same days and same today column in all three.
_Avoid_: Timeline, feed

**Own work**:
What the owner did on an Imported project, as its source reports it: commits by day, and production deploys. Shown on a Track beside what other people did.
_Avoid_: Activity, contribution graph, streak

**Site check**:
The nightly read of an Imported project's live address and what it answered.
_Avoid_: Uptime, health, monitor

## Boundaries

- Name, handle, picture and one line belong to `builders/`. Settings reads and writes them through `/api/builder`; the Profile holds no copy.
- A Profile has no storage. Its one read route, `/api/builder/profile`, only composes what other contexts already hold for the owner. A new fact belongs to the context that owns its evidence; the Profile only projects it.
- A Project and an Imported project are tied by the Project's id, which the Grid stores for each entry when either is made. Never by the repository the Project names, and never by having the same name. What other people did about a project (an Exchange, a role that fits it) names the Project's id, and the Profile reads it back onto the entry that points to it.
- The Profile never reads a private WorkEntry to show someone else.
- Nothing on a Track is inferred. A mark exists because a source reported it on that day.
- What a Call is, and where it stands, is decided by Calls. The Profile shows it.
- What came in on a project (responses to its asks, and the invites still waiting) shows on that project's page, under its asks, for the people who own it. Exchanges owns the responses and Projects owns the invites; the Profile lists them and moves nothing but a reply or a close.
- A Project the person co-owns but did not start is a row in their list that opens to what came in and who took part, read for its starter. Asks stay the starter's alone, and sending, sharing and the picture belong to the starter's Grid, so none of them show on a co-owned row.
- The credits both sides kept reach the owner's Statements through the Profile read (`credits`), from `projectEngagements/`; the Profile stores none of them.

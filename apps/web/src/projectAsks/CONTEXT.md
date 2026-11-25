# Project asks

What a Project's owner says it needs or offers, in their own words. An ask is a record of its own on a Project, not a field of it. Part of Work.

## Language

**Ask**:
One need or offer a Project's owner wrote: a line, their words, who they hope to reach (optional), and the day it stops (within 90 days). A Project can have three asks at a time, drafts and open ones counted together (resolved, expired and withdrawn ones don't count). An ask shows only the words its owner approved.
_Avoid_: Request, listing, opening, opportunity

**Draft**:
An ask only its owner can see. Saving an ask with different words, even a published one, makes it a draft again until the owner approves its exact words. Saving the same words changes nothing.

**Published**:
An ask whose exact words its owner approved on a public Project. It shows on the Project's page, at `/asks/[id]`, in `/feeds/asks.json` and through the public MCP.
_Avoid_: Live, posted

**Open**:
A published ask that is not resolved and not past its day. A Project is open to others while it has one; nothing is stored for that.

**Resolved**:
An ask its owner closed, with how it ended in their words. It stays visible as resolved.

**Expired**:
A published ask past its day. It stays visible as expired and takes no new replies.
_Avoid_: Closed, removed

**Withdrawn**:
An ask its owner took down. It shows nowhere.

## Rules

- Only a Project's owner saves, publishes, resolves or withdraws its asks. An agent key can save drafts, resolve and withdraw, never publish: approving the exact words is the owner's, in person.
- An ask can be published only where the Project's own page is public: its owner's profile is public, the Project is public and the owner has not taken it off their page. Every public read, and answering an ask, checks the same, and that the stored words are the approved ones. When the Project stops being public its published asks are withdrawn, with no resolution recorded; they come back only by approving the words again.
- An ask keeps one id for good. A resolved ask is not reopened; a new ask gets a new id.
- Nothing is suggested, drafted for the owner or matched to a person. A project.md can name asks, and they arrive as drafts. A heading is the ask's name (`### Need: title`): pushing the file again never adds, overwrites or reopens one the Project already has, whether it is a draft the owner edited, approved, resolved or withdrawn.
- A response to an ask is an Exchange kept on the Project (`exchanges/projectStore.ts`), not on one person: every owner and co-owner of the Project reads it and may reply or close it, and a collaborator sees none. The responder is a signed-in account and sees their own response and its reply on the ask's page. A response grants nothing on the Project and credits nobody: asking to be credited is a separate request on the same page, an engagement the owner confirms. An agent key can read what came in on a Project it owns, never respond or reply.
- Pending invites show beside what came in, read-only. An invite stays its own single-use link and is never an Exchange.

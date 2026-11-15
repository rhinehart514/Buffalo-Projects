# Interest

One person telling one Organization, role or event that they care. It is the person's, it ends on its own, and it is never guessed from what they looked at.

## Language

**Interest**:
One signed-in person's saying so about one target. One document per person per target (`interests/{kind}:{targetId}_{uid}`), written only when the person presses a button.
_Avoid_: lead, signal, engagement, subscription

**Target**:
What the interest is about: an Organization, a role (job) or an event, with the Organization it is told to (`organizationId`). A role's Organization is `organizationIdentity(employer).id`; an event's is `event.organization.id`.

**Follow**:
The level for an Organization. "Tell me what's new here."

**Tell me when it opens** / **Tell me about the next one** (level `notify`):
The level for a role or event. The person wants to hear when it is open or comes round again.

**I'm interested** / **I'd come** (level `interested`):
The level for a live role or event. The person is saying they might act on it.

**Shared**:
The person lets the Organization's team see their name and note on that one target. Off unless they switch it on; switching it off removes the name at once.
_Avoid_: public (shared goes to the team, never to the public page)

**Note**:
Up to 280 characters in the person's own words, shown to the team only when shared.

**Expiry**:
Ninety days after it was last said. Saying it again, or renewing, starts the ninety days again. An expired interest is invisible to everyone, including the person's own list.

## Boundaries

- Never inferred. A view, a click, a save or a search never creates or changes an interest.
- Organization teams see counts per target, split by level, and a name and note only where shared and not expired. No emails, no export, no contact.
- The person's own list shows everything they said and lets them withdraw it. Withdrawing deletes the document.
- Account deletion removes every interest the person made (`builders/deletion.ts`).
- Interest tells, and the person is told back. A live `notify` interest is answered from what the index lists after it was said: an event from the same series, else the same host at the same place; a role from the same Organization with the same title (`matches.ts`). The person sees the matches on This week (`GET /api/interest/matches`), with no email needed. The alert digest (`alerts/`) emails the same matches, once each, to people with a verified address, at their alert cadence (weekly when they never chose one) and never after they unsubscribe. An expired interest matches nothing.

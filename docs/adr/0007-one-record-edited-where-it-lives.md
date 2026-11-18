# One record, edited where it lives

An Organization's team worked on its record from `/app/team`, a screen that copied the Organization's roles and events into rows of its own, while the public page showed the same record to everyone else. Two places showed one thing, and the page's own words (description, website, links) had no editor at all once `/manage` was deleted. A role could also be "filled" two ways: an employer's answer from a reply link (`employerReads`) and a team's Adjustment marked closed. We decided the record is edited where it is read: on the Organization's public page, by the people whose grant allows it.

## The page is the workspace

- The public page stays cached and identical for everyone. A signed-in reader's browser asks `GET /api/organizations/[id]/team`; the route checks grants (`edit-authored-fields`, ADR 0006) and answers 404 to everyone else, so a visitor's page never gains a control and a public read never gains private authority.
- A grant holder sees, in place: each role a source listed with one answer (Still hiring, Filled, Always hiring) and Change (pay, place and a line, shown beside the source's words and signed as the team's); each event with Change; the team's own roles, events and programs; one way to add another, which first checks the page's listed roles for the same one and offers to confirm it instead; and the description, website and links, edited inline and saved through `updateAuthoredFields`.
- `/app/team` keeps membership only (invite, remove, leave) and links to the page. The team-scoped organization routes are gone.

## One answer per role

- A role's answer is stored on its Adjustment (`answer`, `answeredAt`, `answeredBy`, `label`, all optional with null defaults, so no document had to change). It is written only by `adjustments.answer`, signed `team:{uid}` from the page or `link:{linkId}` from a reply link. Filled sets `closed`, so the role leaves the jobs list, map, search and agent tools exactly as a closed Adjustment always did; any other answer reopens it.
- It is read only through `roleAnswers.ts`: the Organization page, the job page and the reply screen all show the same answer. Answers a reply link published before this change are still only in `employerReads`; the read model uses them for a role with no Adjustment answer. They stop showing after 30 days like every answer, so the fallback empties itself without a migration.
- A correction never closes a role; only its answer does. Revoking a reply link takes back the answers that link gave and nothing else.

## One page per employer

`/jobs/employer/{slug}` answers 308 to the Organization page only when its employer resolves by identity to that Organization and the Organization page is indexable and lists every opening the collection lists. Otherwise the collection page stays, and the Organization page links to it.

## Claiming in place

- An unclaimed page asks "Is this <Organization>?" with a work-email field: the email door, never a separate sign-up form. Opening the link proves the address.
- An address on the Organization's own website domain (the reply link's domain rule; never a shared mailbox such as gmail.com) takes the page at once: the claim is recorded and approved by the reviewer `work-email`, the grant is issued, and the person joins the Organization's team. Any other address goes to the same review queue operators already decide.
- The claimant always learns the outcome in the product: on the page (its claim status) and at the top of their Team. Emailing the outcome exists only behind `ORGANIZATION_CLAIM_EMAILS=1`, off by default.
- The profiles beta still gates it: an address outside the beta changes nothing and is told so.

## Credits signed by both sides

- A builder saying they worked with an Organization (a proposed engagement) shows on that Organization's page, to its grant holders only, as "N builders say they worked with you": the builder's name and words, Decline (ghost) and Confirm (quiet). Confirming is the Organization's signature.
- A confirmed credit shows on both pages as one statement with two signers: said by the builder, "Confirmed by <Organization> · date". Until then it shows "Waiting for <Organization>" on the builder's page, to its owner only; a public read never shows an unconfirmed credit.
- Either side taking it back (the builder withdrawing a proposal or hiding a credit, the Organization taking back its confirmation) removes it from both pages.

Accepted November 18, 2026, on branch `feat/one-record-org-page`.

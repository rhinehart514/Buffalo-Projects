# Record

The shared grammar of a profile, for people and for organizations: the public page and the owner's Profile. It adds no storage: every statement is computed from evidence that already exists, and says how old it is and who stands behind it.

## Language

**Record**:
A public page about one person or one organization. Not a form, a feed or a directory row.
_Avoid_: Profile card, listing

**Pulse**:
The first thing a Record says: what is true now, how current that is, and what changed. Computed from public evidence only.
_Avoid_: Status, activity feed, score

**Evidence**:
A dated fact a Pulse is built from: a shipped project, a public update, a GitHub commit, a vouch, an organization credit, a job opened or closed, an event.
_Avoid_: Signal, engagement metric

**Stands behind**:
Who makes an Evidence claim true. A person said it, another person confirmed it, an organization credited it, a public source was read, or GitHub reported it. Always shown with the claim.
_Avoid_: Verified, trust level

**Statement**:
Evidence that is kept true: what a Record says, who stands behind it, when it happened, and when a machine last checked it still holds. It fades as the check ages (full weight today, floor after 30 days) and is never hidden for being old. A check that finds the opposite keeps the statement, marked as not holding. `statements.ts`; the Grid's nightly import and agent checks produce them in `projectImport/statements.ts`. Statements also come from finished Exchanges and from what a person says they want. Owner-facing first: the Profile reads them; nothing public reads them yet.
_Avoid_: Claim, badge, verified

**Fact kind**:
Which of six parts of a person's Record a Statement belongs to: work, skill, paper, tie, term or want. Each kind is computed by the module that owns its evidence (the Grid for work, `exchanges/` for ties and answered asks, `wants/` for wants and terms). The Record stores none of them.
_Avoid_: Category, section, tag

**Exchange**:
One thing between a person and another party, kept as dated moves: a question asked, a question received, an application, an agreement. Owned by `exchanges/`. A response to a Project's ask is the one Exchange kept on a Work Project instead of a person: every owner and co-owner of the Project reads it, and the responder, a signed-in account, reads their own. When the other side takes part, what they did becomes a Statement they stand behind; what the owner only recorded is the owner's word and says so.
_Avoid_: Request, thread, deal, engagement. The kind for a question is `question`; "ask" means a Project's ask (see projectAsks).

**Freshness**:
How old the newest Evidence is, in plain words. Reported at every age; a Record never hides that it is old.
_Avoid_: Health, liveness score

**Since visit**:
What changed in a Record since this browser last opened it. Stored only in that browser's localStorage; Buffalo Projects does not learn who looked.
_Avoid_: Views, followers, notifications

## Boundaries

- A Pulse reads public projections only. It never reads private WorkEntries, private Projects or an unconfirmed credit.
- No number ranks people. Counts say how many people or organizations stand behind a claim, never how good someone is.
- A relationship appears only when both sides agreed to show it, or a public source states it.

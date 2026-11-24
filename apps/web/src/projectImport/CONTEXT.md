# Project import

The Grid: the projects a builder brings in (read from GitHub, added by their address, or named with nothing else yet), the checks run on them, and what the owner chose to let out. Part of the Work context.

## Language

**Stage**:
Where a Project stands: Idea, Building, Live, Used or Paid, the highest step its evidence holds. Never typed by anyone. Each step names its proof: Idea has nothing yet but a name; Building is a repo (with commits in the last 30 days, else its last commit), an address that has not answered, or a photo of it the owner put up; Live is an address that answered the nightly site check, a page that exists behind a sign-in wall, or a production deploy; Used is opens by other people, answers, or a users Result in the last 30 days; Paid is a revenue Result above zero in the last 90 days.
_Avoid_: Product state, status, phase, maturity, funnel

**Quiet**:
A modifier on any Stage, not a step: nothing moved on the Project in 30 days. A site check running is not movement.
_Avoid_: Dormant, stale (a stale Result is another thing)

**Revenue and users Results**:
The Results that say a Project earns money or has visitors. When one is above zero the Project can reach Paid or Used.
_Avoid_: Revenue keys, metrics

## Rules

- Stage is read, never written. A Project cannot be set to Live; it answers or it doesn't.
- A Project's Stage everywhere else (its public page, `/b/[handle]/json`, organization discovery) is the Grid's, read from the public repository whose entry is tied to the Project by its stored id (`projectStage.ts`). With no such repository there is no Stage, and a thing added by address or by name has none. The typed stage Projects used to carry is retired: inputs drop it and stored values are ignored.
- A teammate's Project is read from what the team may see (its repo, its address, its Results). Opens and answers belong to the owner's own exchanges, so they count only on the owner's own view.

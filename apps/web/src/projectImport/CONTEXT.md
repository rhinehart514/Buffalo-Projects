# Project import

The Grid: the projects a builder brings in (read from GitHub, added by their address, or named with nothing else yet), the checks run on them, and what the owner chose to let out. Part of the Work context.

## Language

**Product state**:
Where a Project stands: Idea, Building, Live, Used or Paid, the highest step its evidence holds. Computed in `productState.ts` and never typed. Each step names its proof: Idea has no repo and no address; Building is a repo (with commits in the last 30 days, else its last commit) or an address that has not answered; Live is an address that answered the nightly site check, or a production deploy; Used is opens by other people, answers, or a users result in the last 30 days; Paid is a revenue result above zero in the last 90 days.
_Avoid_: Stage (as a stored field), status, maturity, funnel

**Quiet**:
A modifier on any Product state, not a step: nothing moved on the Project in 30 days. A site check running is not movement.
_Avoid_: Dormant, stale (a stale Result is another thing)

**Revenue and users keys**:
The Result keys Product state reads, listed in `productStateKeys.ts` (`stripe-revenue`, `vercel-visitors`). A connection posts a Result under one and the Project's state follows. Add a key there only when its Result means money or visitors.

## Rules

- Product state is read, never written. A Project cannot be set to Live; it answers or it doesn't.
- A teammate's Project is read from what the team may see (its repo, its address, its Results). Opens and answers belong to the owner's own exchanges, so they count only on the owner's own view.

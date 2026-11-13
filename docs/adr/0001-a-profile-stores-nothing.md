# A Profile stores nothing

A person's Profile shows projects, people, calls, a team and results, and it would be natural to give it a read model of its own. We decided it has no storage and no route: every fact stays with the context that owns its evidence (the Grid, Exchanges, Teams, Wants, Papers, Calls, Work), and the Profile composes them on each read. The cost is one read per owner and a projection that knows several contracts. The gain is that nothing on a Profile can drift from its source, a private fact cannot leak through a copy, and deleting an account needs no Profile cleanup.

Accepted November 13, 2026.

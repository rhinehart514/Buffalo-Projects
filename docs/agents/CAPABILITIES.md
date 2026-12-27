# Find the existing behavior

Paths below start at `apps/web/src/` unless marked otherwise. Use [architecture](../architecture.md) for ownership, [MCP](../mcp.md) for tool contracts and [operations](../operations.md) for release and measurement. Verify the relevant row against the checkout.

| Need | Start with | Check before extending |
| --- | --- | --- |
| Understand a request | `search/publicSearch.ts`, `search/requestReading.ts`, `search/jobs/` | Which constraints survived parsing and relaxation? |
| Show a fact across surfaces | `composition/objects.ts`, `surfaces/`, `adapters/mcp/` | Compare source, date, omissions and opt-outs across callers. |
| Check a funding rule or selling window | `funding/fit.ts`, `selling/catalog.ts` | Distinguish unknown, expired and explicitly open. |
| Read an address or past purchase | `publicRecords/city/`, `publicRecords/purchases.ts` | Check jurisdiction, ambiguous addresses and the period covered. |
| Save and revisit | `listings/`, `next-steps/changedSinceSaved.ts`, `week/service.ts` | Can this kind be saved? What facts survive the first save? |
| Watch for change | `changes/`, `week/matches.ts`, `alerts/`, `notices/` | Separate change detection, permission and delivery. |
| Find what fits a project | `scout/openings.ts`, `scout/store.ts`, `scout/gate.ts` | Check supported kinds, repeated openings and who may share an answer. |
| Record progress | `projectRecord/core.ts`, `projectRecord/evidenceStore.ts` | Check who wrote the event and what it proves. |
| Coordinate a next step | `projectRecord/handoffs.ts`, `projectRecord/doneWhen.ts` | Who may approve? What closes the request? |
| Let an organization answer | `organizationRecord/`, `organizations/roleAnswers.ts`, `exchanges/` | Who speaks for it? When does the answer expire? |
| Measure use | `demand/`, `census/`, `projectRecord/adoption.ts` | Identify the unit counted and what automation can produce. |

## Check one path

Follow one fixture through the owning rule and a caller. Read the nearest negative test. Look for a second caller that reimplements the same rule or silently drops a field. If a route is absent, search for a gate before rebuilding it.

Report status precisely. Code proves implementation. A passing test proves the tested case. A live read proves availability for that caller at that time. Repeated use and real-world outcomes require separate evidence. See [gated features](../architecture.md#built-gated-off).

Keep this index short. Change a row when its entry point moves. Keep counts, flag values and full tool lists in their existing sources.

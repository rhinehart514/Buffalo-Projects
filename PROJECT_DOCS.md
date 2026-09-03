# Buffalo Projects Documentation Map

Keep present truth separate from product history. The repository contains
several complete but superseded product directions, so an implemented route or
confident old brief is not automatically a current commitment.

## Start here

- `MISSION.md`: durable promise and boundaries.
- `POSITIONING.md`: current public claim and approved language.
- `STRATEGY.md`: current choices, sequence, measures, and non-goals.
- `FORWARD.md`: immediate execution order and gates.
- `COMPANY-THESIS.md`: long-term ambition that current rooms may earn.
- `gtm-context.md`: live offer, audience, channels, and proof state.
- `GTM-ENGINE.md`: operating doctrine for turning interest into an incubator
  session that advances real work.
- `README.md`: repository setup and the distinction between current offer and
  inherited software.

Together these say: Buffalo Projects Incubator is collecting interest only.
The planned first format is a free, in-person working incubator for 12 people
at 469 Franklin Makerspace, twice monthly from 5–8 PM. People move an idea,
project, or practical problem forward. Beginners are welcome. There is
no startup requirement, equity, pitch day, paid funnel, announced date, or
active incubator.

## Implementation references

- `DOMAIN.md`: current stored entities, privacy, serialization, and known
  schema drift. It documents inherited software, not the current public offer.
- `WORK-SPEC.md`: historical work-record redesign and implementation notes.
  It is retained as a dated technical receipt, not current product authority.
- `structure.md`: relationship between the current community activity and
  inherited software.
- `DESIGN.md` and `PRIMITIVES.md`: visual and interaction rules. Public copy
  still yields to `POSITIONING.md`.
- Current route tree: `apps/web/app`
- Free jobs MCP contract and connection guide: `docs/jobs-mcp.md`
- Web services: `apps/web/src/services`
- Domain types: `apps/web/src/types/domain.ts`
- Shared schema: `packages/schema/src/index.ts`
- Firebase rules: `firestore.rules` and `storage.rules`

## Historical and research documents

Files under `docs/features` are generally point-in-time feature decisions.
Files under `docs/internal` may be research, rejected directions, or old
operating systems. Dated research is evidence of what was considered, not a
standing request to build it.

In particular, Project Drop, proof profiles, work records, opportunity
routing, selective matching, weekly cohorts, and speaker-led programming are
historical product ideas unless a current authority document explicitly
revives them.

Buffalo Projects' lineage is:

```text
entrepreneurial tools and project context
-> community-owned project showcase concept
-> proof profile and work record
-> proposed matched cohort
-> Buffalo Projects Incubator interest intake and work-first incubation
```

The durable thread is that local builders should not build invisibly or alone,
and their work should remain theirs.

## Ownership

| Question | Owner |
| --- | --- |
| Why does Buffalo Projects exist? | `MISSION.md` |
| What can the public honestly do now? | `POSITIONING.md`, `gtm-context.md` |
| What are we testing and refusing now? | `STRATEGY.md` |
| What happens next? | `FORWARD.md` |
| What larger organization could real rooms earn? | `COMPANY-THESIS.md` |
| How should interest and the first incubator session be operated? | `GTM-ENGINE.md` |
| What does the inherited code store and render? | code, tests, then `DOMAIN.md` |
| What should the interface feel like? | `DESIGN.md`, `PRIMITIVES.md` |

## Precedence

1. Code, tests, and rendered behavior own implementation truth.
2. `MISSION.md` owns the durable commitment.
3. `POSITIONING.md` owns current public claims.
4. `STRATEGY.md` and `FORWARD.md` own current decisions and order.
5. `gtm-context.md` owns live operating facts.
6. Technical documents own only their named implementation question.
7. Dated feature briefs, audits, research, and generated status exports are
   historical unless explicitly reactivated.

When implementation and positioning disagree, describe both honestly. Do not
rewrite public strategy around inherited code, and do not claim that planned
community software or governance already exists.

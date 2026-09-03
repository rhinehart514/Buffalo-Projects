# Lightcast and the Organization workforce wedge

**Checked:** 2026-09-02
**Question:** Where can Lightcast create the highest-leverage Organization-side capability for Buffalo Projects, and what should the first product and market probe be?
**Status:** Dated research and one possible recommendation. It is not an adopted product decision, evidence of Lightcast access, authorization to contact an Organization, or proof that an Organization will pay. The later [`workforce-organization-market-divergent-primary-2026-09-02.md`](workforce-organization-market-divergent-primary-2026-09-02.md) reopens this note's employer-first conclusion and places it among materially different markets.

## Evidence boundary

This note combines current Buffalo Projects repository evidence with Lightcast documentation retrieved through Context7 on 2026-09-02. The Lightcast documentation establishes available API families and example use cases. It does not establish that Buffalo Projects has credentials, the required product scopes, sufficient quota, contractual storage or display rights, acceptable unit economics, or permission to expose Lightcast-derived data publicly.

Buffalo Projects currently has a dated catalog of 110 hiring Organizations, 54 with active openings and 27 with at least three active openings in the 2026-08-26 snapshot. It has source-backed Job records, stable Organization identities, public employer collections, and source provenance. It does not have historical Job observations, verified Organization contacts, a live Organization stewardship workflow, Lightcast integration, employer usage, a paying Organization, or proof that its local snapshot represents the full regional market.

## The call

Use Lightcast to turn a hiring Organization's current openings into one **workforce decision brief**, not to launch a labor-market dashboard, candidate marketplace, or Organization directory.

The first promise should be:

> We will show what your current openings imply about the skills you are competing for in Buffalo, where the market is tightening, and one change you can make now.

Buffalo Projects contributes what Lightcast does not: a maintained local Organization and source graph, the exact openings an employer currently publishes, local context, a direct correction path, and follow-through around one decision. Lightcast contributes normalized skills, titles, occupations, companies, market demand, wages, and regional benchmarks. The combination is more valuable than either a local jobs list or a generic labor-market report.

The brief is the acquisition surface. If an Organization keeps a question active, corrects its facts, or returns when the market changes, the same object can deepen into Organization-controlled continuity. The module is earned by repeated workforce decisions; it is not introduced as a dashboard or a new top-level destination.

## What the Lightcast API makes possible

Context7 resolved the official documentation as `/websites/lightcast_io_lightcast-api`. The relevant documented capabilities are:

| Lightcast capability | Documented surface | Buffalo Projects use |
| --- | --- | --- |
| US Job Postings Analytics | totals, time series, nested rankings, and ranking distributions | Compare an Organization's openings with demand by occupation, skill, company, industry, and geography. |
| Career and Job APIs | companies, postings, desired skills, titles, and time series for a career and geography | Explain who else is hiring for similar work and which skills recur in the local market. |
| Talent Benchmark | current demand, year-over-year momentum, advertised-wage comparison, and related benchmarks | Turn raw counts into a decision: scarce role, compensation pressure, or changing demand. |
| Classification | normalize companies and titles; extract and classify skills; classify postings and occupations | Convert Buffalo Projects' source-owned Job text into stable taxonomies without replacing the original words. |
| Skills API | skills, types, and identifiers | Build a reusable skills layer across Jobs, Projects, training, and Organization needs. |
| Core labor-market data | government labor-market data referenced by the documentation | Add employment, wage, projection, demographic, and staffing-pattern context after product access is confirmed. |

Documented Skills API authentication uses one-hour OAuth bearer tokens from `https://auth.emsicloud.com/connect/token` with an open scope such as `lightcast_open_free` or `emsi_open`. Broader job-posting, benchmark, company, profile, and labor-market products may require separately entitled scopes. The documentation also exposes taxonomy-version parameters for company, title, NAICS, CIP, and occupation classifications; Buffalo Projects would need to record those versions with every derived observation.

Relevant documentation:

- [US Job Postings Analytics](https://docs.lightcast.io/lightcast-api/reference/dimensions-5)
- [Career job companies, postings, skills, titles, and time series](https://docs.lightcast.io/lightcast-api/reference/occupation_benchmark_get_dimensions)
- [Talent Benchmark methodology](https://docs.lightcast.io/lightcast-api/docs/talent-benchmark-explained)
- [Classification capabilities](https://docs.lightcast.io/lightcast-api/reference/lotleveltitletitleslug-1)
- [Skills API overview and authentication](https://docs.lightcast.io/lightcast-api/reference/overview-skills)
- [Authentication quickstart](https://docs.lightcast.io/lightcast-api/docs/quickstart-authentication)
- [Rate-limit and quota documentation route](https://docs.lightcast.io/lightcast-api/docs/rate-limits-and-quotas)

## Possibilities ranked

| Possibility | Immediate Organization result | Compounding Buffalo asset | Market leverage | Judgment |
| --- | --- | --- | --- | --- |
| Workforce decision brief | Improve one hiring, compensation, role-design, or workforce-planning decision | Local Organization–Job–occupation–skill–market graph plus observed decisions | High | **Build first.** It begins with current data and a named decision. |
| Live role improvement | Rewrite requirements, broaden adjacent skills, and compare advertised pay before an employer republishes | Evaluated role-design capability and change history | High | Deepen after briefs reveal repeated role problems. Do not promise applicant volume. |
| Organization workforce watch | Return only when demand, wage, competitor, or skill conditions materially change | Temporal local demand Intelligence and voluntary return | High | Best retention layer once historical observations and licensing permit it. |
| Regional workforce brief for institutions | Answer sector, occupation, training, and investment questions | Cross-Organization regional Intelligence and institutional distribution | Medium-high | Larger contracts, but slower, crowded, and vulnerable to becoming bespoke reporting. Enter after employer-side proof. |
| Training-to-demand alignment | Compare curricula or programs with current regional skill demand | Program–skill–occupation–employer relationships | Medium-high | Strong second customer class; requires separate Program authority and outcome evidence. |
| Skills enrichment inside public Jobs | Normalize and expose skills and adjacent occupations | Better individual discovery and Buffalo Apply | Medium | Valuable Infrastructure, weak Organization GTM by itself. Use underneath the brief. |
| Career navigation for individuals | Show career transitions and local demand | Individual usefulness and pathway evaluations | Medium | Keep free; Lightcast already sells close substitutes and this does not introduce Organization-side economics. |
| Candidate or private-demand marketplace | Deliver people or inferred intent to employers | Potential transaction flow | Superficially high | Reject. It conflicts with privacy and trust boundaries and requires supply Buffalo Projects does not have. |
| General Organization portal | Let Organizations manage records and analytics | Accounts and administrative state | Low | Reject as the entry. It asks for behavior before delivering value. |
| White-label institutional dashboard | Give an institution a branded market view | Contract revenue | Medium | Reject first. It risks bespoke consulting, indirect distribution, and dependence without shared learning. |

## The first product: one brief around one decision

The brief should not summarize everything Lightcast knows. It should answer a live Organization question such as:

- Are we asking for a skill combination that is unusually scarce here?
- Is our advertised pay materially out of line with comparable regional roles?
- Which requirements are narrowing the qualified pool without changing the work?
- Which adjacent titles or skills should we include?
- What changed in local demand since we opened this role?
- Should we hire, train, contract, or redesign this work?

The smallest coherent output has five parts:

1. **Your current openings.** Source-owned titles, locations, dates, requirements, and links from Buffalo Projects.
2. **What they imply.** Normalized occupations and skills, with the original language preserved and every derived classification labeled.
3. **The Buffalo comparison.** Regional demand, momentum, advertised wage position, competing employers, and the period and geography used.
4. **The decision.** One strongest recommendation plus the evidence and uncertainty that support it.
5. **The next move.** Review a requirement, revise a live role, watch the market, or take the result elsewhere. The employer owns the role and hiring decision.

Every number needs a date range, geography, source family, taxonomy version, and interpretation. “Buffalo” cannot silently mean city, county, metro, commuting zone, or Western New York. A Lightcast-derived inference cannot be presented as an Organization assertion, and an Organization correction cannot rewrite Lightcast's underlying market data.

## How the Organization module should appear

`Organization` remains a stable identity and a deep domain module, not a homepage category.

The module has three distinct projections:

| Projection | Audience | Content | Authority |
| --- | --- | --- | --- |
| Public Organization inspector | Anyone | current source-backed Jobs and Events, evidenced roles and Places, source receipt, correction path | Buffalo Projects publishes only supported public claims; each Source Owner keeps its action. |
| Workforce decision brief | Invited Organization contact | Organization's public openings plus licensed market comparison and one recommendation | The Organization owns its hiring question and decision; Buffalo Projects owns the analysis and states its limits. |
| Organization continuity | Authorized Organization collaborators after repeated use | kept briefs, corrections, watches, decisions due, and delivered follow-through | Scoped roles and retention are introduced only when needed; no access to individual searches, private Projects, or applicants. |

The first campaign needs only the first two. A persistent account, multi-user roles, and a supervisory view should wait until at least five Organizations return for a second decision, three ask for shared access, or manual continuity becomes the bottleneck. This preserves the existing `Bring your organization` contribution path while giving it a stronger reason to exist.

## Data and architecture boundary

The implementation should preserve four kinds of truth rather than merging them:

```text
Organization-owned Job source
          │
          ▼
Buffalo Projects published Job observation ──► stable Organization identity
          │                                      │
          ▼                                      ▼
Lightcast classification                  licensed market observation
          │                                      │
          └────────────► dated decision brief ◄──┘
                                  │
                                  ▼
                    Organization correction / decision
```

- The Jobs domain continues to own published Job semantics and source actions.
- A workforce-intelligence module owns Lightcast requests, taxonomy versions, licensed observations, comparison logic, evaluations, and degraded states.
- The Organization domain owns stable identity, authorized contacts, Organization submissions, and claim-level authority.
- A projection compiler produces the dated brief. It does not write Lightcast fields back into the canonical Job or Organization record.
- Public serializers exclude licensed fields unless the contract explicitly permits redistribution.
- Raw Organization questions, private plans, internal compensation, and decisions remain private and minimized.
- The system must work when Lightcast is unavailable: retain the source-backed openings, identify the missing comparison, and avoid stale benchmark claims.

This is consistent with ADR 0007's deep-module architecture: Lightcast is a replaceable provider behind a workforce-intelligence capability, not a new dependency imported into Jobs, Organizations, or public query projections.

## First probe

Run a 12-Organization concierge probe from the current employer catalog:

- select Organizations with 5–40 current openings, clear Buffalo/WNY relevance, an official employer source, and enough role variety to make a comparison useful;
- exclude employers whose snapshot is dominated by ambiguous national or remote listings until geographic classification is reliable;
- create a one-page preview from public data for each Organization;
- deliver the full brief only after an appropriate Organization contact agrees to review the analysis;
- ask for one decision the brief could improve, not a generic product demo;
- refresh the brief once within 14 days and observe whether anything changed or whether the Organization returns;
- keep the first run manual enough to learn which Lightcast observations change a decision, then automate only repeated transformations.

The probe should compare each Lightcast-assisted recommendation with two baselines: the raw Buffalo Projects openings alone and an ordinary web-research answer. The API earns a durable place only when it improves decision quality or materially lowers repeat delivery cost.

## Proof gates

Continue if, across 12 invited Organizations:

- at least 6 appropriate contacts review a brief;
- at least 4 say the brief changed or confirmed a real decision with evidence they did not already have;
- at least 3 take a concrete next step, such as revising a requirement, reviewing compensation, changing a sourcing path, or keeping a watch;
- at least 3 return for the 14-day refresh or a second workforce question;
- at least 2 pay for a complete decision sprint after seeing a preview;
- later briefs reuse normalization, market observations, and evaluation logic enough to bring median human review below 30 minutes; and
- no public or private output violates the Lightcast contract, Organization authority, or Buffalo Projects privacy boundary.

Stop or change the move if the analysis repeats information employers already receive from their ATS or Lightcast, the local geography is too thin to support useful comparison, employers want candidate leads rather than better decisions, every brief requires bespoke analyst work, licensing prevents the intended output, or willingness to pay remains absent after the usefulness is demonstrated.

## Licensing and access gate

Before implementation or external claims, obtain written answers from Lightcast for:

1. Which API products and scopes cover US Job Postings Analytics, Talent Benchmark, Classification, Skills, Companies, and Core LMI?
2. May Buffalo Projects store raw responses, normalized identifiers, derived metrics, and historical observations, and for how long?
3. Which fields or aggregates may appear in an Organization-facing brief, downloadable file, public page, API, or model context?
4. What minimum aggregation, attribution, caching, deletion, and refresh rules apply?
5. What quotas, overage pricing, concurrency limits, and geographic granularity apply to the intended 12-Organization probe?
6. Can Buffalo Projects use its own source-owned Job postings as classification inputs?
7. What happens to stored and derived observations if the agreement ends?

Until those answers exist, the open Skills API can support a bounded technical spike, but the campaign cannot promise a Lightcast-powered market comparison.

## What this changes

Lightcast should not become the reason Buffalo Projects launches Organizations. It makes one Organization-side result newly practical: turning scattered openings and market data into a decision an employer can act on. That result can create revenue, repeat change events, source corrections, and reusable skills Intelligence while improving the individual Jobs and Project experiences underneath.

The larger opportunity is not employer analytics software. It is a maintained regional capability graph that can answer what Buffalo's Organizations are trying to make happen, what skills and supply that work requires, where demand is changing, and what action can move it. The workforce brief is a credible way to earn that position from a complete result rather than announcing it.

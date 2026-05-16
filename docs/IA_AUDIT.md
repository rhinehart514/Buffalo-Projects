# Buffalo Projects IA Audit

## Current Decision

The authenticated app has been reset to the v1 project workspace IA:

```txt
Now -> Projects -> Sources -> Use -> Signals
```

This replaces the prior feature-split app across capture, project, share, signals, sources, profile, opportunities, and cohort.

## Why

The old IA made the product feel like many feature destinations. The v1 product needs to feel like an intelligent project workspace:

```txt
Add raw work
-> Extract project
-> Review/approve
-> Publish
-> Use
-> Learn from signals
```

The public product can use "open-source project accelerator" as posture, but the authenticated IA stays focused. Accelerator energy should be felt through project momentum, readiness, vouches, cohorts, opportunities, and private operator review, not through new top-level app sections.

## Canonical Authenticated Routes

```txt
/app
/app/projects
/app/projects/new
/app/projects/[projectId]
/app/projects/[projectId]/[section]
/app/sources
/app/use
/app/signals
/app/settings
```

## Deleted Authenticated Routes

Standalone capture, audit, share, signal, source, profile, opportunity,
and cohort app routes were removed from the authenticated IA.

## Migration Map

| Previous surface  | V1 surface                       |
| ----------------- | -------------------------------- |
| Raw work intake   | Now composer                     |
| Project audit     | Now queue + project workshop     |
| Project packaging | Use                              |
| Analytics         | Signals                          |
| Source settings   | Sources                          |
| Profile           | Settings + public project editor |
| Opportunities     | Use + public opportunities       |
| Cohort            | Use + public cohorts             |

## Regression Risks

- If Now becomes a passive grid of cards, the command-surface problem returns.
- If Sources feels like settings, MCP will feel bolted on.
- If Use only copies links, Buffalo loses external leverage.
- If Signals is chart-first, it stops helping the builder decide what to do next.
- If deleted routes reappear, the IA will drift again.

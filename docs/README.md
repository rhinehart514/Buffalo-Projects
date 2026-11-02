# Documentation

## Current

| Document | Question answered |
| --- | --- |
| [Operating model](product/operating-model.md) | What has Jacob decided, what is still a choice, and which boundaries hold? |
| [Roadmap](roadmap/README.md) | What's live, unmerged, local-only, and next, and how it's performing (dated indicators, with how to re-measure each one)? |
| [Codebase map](architecture/codebase.md) | Where does behavior live, and how does data reach production? |
| [Public MCP](architecture/public-mcp.md) | Which endpoint should a client use, and what can it do? |
| [Jobs MCP](jobs-mcp.md) · [Events MCP](events-mcp.md) | The compatible single-domain endpoints. |
| [Buffalo intelligence](intelligence/README.md) | Discovery search, judgments, private intentions and watches. |
| [Projects and Organizations](design/project-organizations.md) | How an Organization asks for, supports, uses or confirms a builder's Project, and when that's credited publicly. |
| [Project model and agent tasks](design/project-model-and-agent-tasks.md) | The internal, flag-gated Project model. |
| [Private project encryption](security/private-project-encryption.md) · [Build privacy](architecture/build-privacy.md) | Security boundaries for private work. |

## Runbooks

| Runbook | Use it for |
| --- | --- |
| [Release](runbooks/release.md) | Merging, deploying, the daily refresh, search-engine notification, rollback. |
| [Status](runbooks/status.md) | Checking what production is serving. |
| [Jobs accuracy audit](runbooks/jobs-accuracy-audit.md) · [Events accuracy audit](runbooks/events-accuracy-audit.md) | Weekly checks of published listings. |
| [robots.txt](runbooks/robots.md) | How collectors obey robots.txt. |
| [Ship or open](runbooks/ship-or-open.md) | What qualifies for the weekly obligation. |
| [Buffalo Inbox](operations/buffalo-inbox.md) | Forwarded newsletters into the events review queue. |
| [Intelligence operations](intelligence/operations.md) | Running the discovery index and watches. |

## Evidence and history

- `releases/<date>/` holds dated verification and audit records. They're evidence for that date and commit, not current promises.
- `typed-ingestion/` is the September 2026 build log for typed AI ingestion and Jev, live since 9/25.
- `cohort-integration.md` documents the September cohort integration.
- `topology/` and `seo-keywords.md` are earlier reference material.

A newer decision in the operating model overrides older research or release notes.

## Keeping this current

- **A changed decision** updates the operating model and keeps the old reasoning dated.
- **A new capability** updates the codebase map and its owning doc. Live, unmerged and local-only states go in the roadmap.
- **Private strategy, research and partner notes** go in the untracked `founder/` folder, not here.

No documentation here grants authority to deploy, publish another person's work, promise equipment access, contact a partner or spend money.

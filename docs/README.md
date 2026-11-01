# Documentation

## Current working documents

| Document | Question answered |
| --- | --- |
| [Operating model](product/operating-model.md) | What has Jacob decided, and what remains a choice? |
| [Execution roadmap](roadmap/README.md) | Which project owns the next outcome, and what proves it works? |
| [Buffalo intelligence](intelligence/README.md) | What is implemented in discovery, judgments, private intentions and watches? |
| [Codebase map](architecture/codebase.md) | Where does behavior live, and what is actually connected? |
| [Public MCP](architecture/public-mcp.md) | Which endpoint should a client use, and what can it do? |
| [Projects and Organizations](design/project-organizations.md) | How does an Organization ask for, support, use or confirm a builder's Project, and when is that credited publicly? |
| [Ship or open](runbooks/ship-or-open.md) | What qualifies for the weekly obligation without exposing others' work? |
| [Release](runbooks/release.md) | What must pass before a change is live? |
| [Jobs accuracy audit](runbooks/jobs-accuracy-audit.md) | How often is a published job right, and how is that checked each week? |
| [robots.txt](runbooks/robots.md) | How does every collector obey robots.txt, and what happens when a source is blocked? |
| [Buffalo Inbox](operations/buffalo-inbox.md) | How do forwarded newsletters reach the events review queue, and what must be set up before it is live? |
| [September 21 verification](releases/2026-09-21/verification.md) | What was inspected or executed during this change? |
| [October 31 Bing Webmaster](releases/2026-10-31/bing-webmaster.md) | Which Bing recommendations were inspected, what changed, and what remains unproven? |
| [October 31 SEO setup](releases/2026-10-31/seo-setup.md) | What is verified live, which SEO fixes are prepared, and what still blocks release and measurement? |
| [October 31 Google audit](releases/2026-10-31/google-audit.md) | What do Search Console and GA4 actually report, and which measurement and indexing issues are verified? |
| [November 1 measurement fixes](releases/2026-11-01/analytics-fixes.md) | Which Google settings are live, which fixes are implemented, and what blocks release? |

Existing technical records remain useful: [Jobs MCP](jobs-mcp.md) documents the compatible Jobs-only endpoint; [cohort integration](cohort-integration.md) records earlier integration behavior and checks. Treat dated test counts as evidence for that date and commit, not the present release.

## History and maintenance

`releases/` preserves dated evidence. `security/` preserves security records. They are not competing sources of current product promises.

Issue #43 records the roadmap reset; #44–49 own execution outcomes. The roadmap links them without reproducing every issue body. A new capability changes its owning architecture document and adds dated verification. A changed product decision updates the operating model and the affected issue, preserving the old reasoning as history.

No documentation here grants authority to deploy, publish another person's work, promise equipment access, contact a partner or spend money.

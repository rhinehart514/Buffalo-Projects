# Buffalo Projects V1 IA / UX

**Status:** canonical v1 product map  
**Principle:** command input as the center  
**V1 loop:** raw work -> structured project -> review -> public project -> use -> signal -> stronger project

## Product Thesis

Buffalo Projects is an intelligent project workspace. The builder should not manage a profile like admin software. They should tell Buffalo what changed, connect the places where work already lives, approve suggested project, and use that project in the real world.

The product promise is:

```txt
Tell Buffalo what changed.
Buffalo turns it into project.
You approve it.
Then use it somewhere real.
```

## Canonical App IA

```txt
App
/app                       Now
/app/projects              Projects
/app/projects/new          Add Project
/app/projects/[projectId]  Project Workshop
/app/projects/[projectId]/[section]
/app/sources               Sources
/app/use                   Use
/app/signals               Signals
/app/settings              Settings
```

There are no standalone authenticated routes for capture, project audit, share, signal charts, source settings, cohort, opportunities, or profile. Those capabilities are folded into the canonical spaces.

## Primary Spaces

### Now

Purpose: the command surface.

Jobs:

- paste or describe raw work
- ask Buffalo what project is missing
- review source suggestions
- see one next move
- see recent project and recent signals

Primary UI:

- AI-style project composer
- project queue
- current project object
- next action rail
- signal snapshot

### Projects

Purpose: project objects.

Jobs:

- manage projects
- open the project workshop
- edit summary, role, live URL, repo, evidence, privacy, and project claims
- keep the public preview close to the editing surface

Each project should answer:

- what was built
- what it shows
- what evidence supports it
- what is missing before sending

### Sources

Purpose: MCP and work-source connections.

Jobs:

- connect where work already lives
- review source health
- choose what syncs into project
- make source activity feed Now

V1 source posture:

- GitHub is the core technical source
- URL monitoring is the live artifact source
- Square, Instagram, Substack, and similar sources are evidence sources
- future MCP connectors should appear here, not in Settings

### Use

Purpose: project launcher.

Jobs:

- copy profile or project links
- request a vouch
- draft direct-send copy
- route project into opportunities or cohorts
- package project for external contexts

Use cases:

- recruiter
- mentor
- opportunity
- cohort
- LinkedIn
- vouch request
- interview prep
- project export

### Signals

Purpose: feedback loop.

Jobs:

- show who opened, clicked, vouched, or ignored
- summarize viewer intent
- suggest what to improve before sending again

Signals should not become chart-first. Signals exist to drive the next project action.

## Deleted Legacy IA

Standalone capture, audit, share, signal, source, profile, opportunity,
and cohort app routes are intentionally removed.

Their work moved here:

| Old capability              | New home                                |
| --------------------------- | --------------------------------------- |
| Raw work intake             | `/app` Now composer                     |
| Project audit/readiness     | Project workshop and Now queue          |
| Project packaging/export    | `/app/use`                              |
| Analytics                   | `/app/signals`                          |
| Source settings             | `/app/sources`                          |
| Identity/profile editing    | `/app/settings` and public page editing |
| Authenticated opportunities | `/app/use` and public `/opportunities`  |
| Authenticated cohort        | `/app/use` and public `/cohorts`        |

## Product Rules

- No public claim becomes public without user approval.
- No AI output ships without provenance.
- No surface exists only to summarize data.
- Sources are evidence, not settings.
- Use is outcome packaging, not only link copying.
- Signals must recommend a next action.
- Settings is only account, privacy, and preferences.

## Public IA

```txt
/
/example
/how-it-works
/cohorts
/opportunities
/opportunities/[id]
/b/[handle]
/b/[handle]/[project]
/vouch/[token]
/invite/[token]
/signin
/signup
/join
/legal/privacy
/legal/terms
```

Public pages display project. App pages strengthen, use, and learn from project.

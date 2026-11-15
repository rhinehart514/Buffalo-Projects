# An Organization speaks through a Team

Organizations had two kinds of "team": Team (people who see each other's work in the profile app) and an Organization's grants (owner, steward, viewer, with emailed invitations, managed in the old `/manage` workspace that no Organization had used). We decided an Organization is worked on through one ordinary Team that speaks for it. Merging the two membership stores was the alternative, and we didn't take it: grants are read by claims, reply-link delivery, Spaces, Cohorts, Project engagements and account deletion. Instead a Team names at most one Organization, an Organization has at most one Team (`organizationTeams/{organizationId}`, written in the same transaction that starts the Team), and a granted claim, whether by reply link or by review, puts the person it names on that Team, starting the Team when there is none.

Being on the Team grants nothing over the Organization's record. The Team sees the Organization's public record (its open roles and events) where it already works, and only grants change the record. This overturns "A team is not an Organization" in `teams/CONTEXT.md`.

**Consequences**

- A teammate invited by link sees the Organization's work but can't edit its page; the page's grants still decide that.
- When the last person leaves, the Team ends and the link goes with it, so the next granted claim starts a new Team.
- Grant holders who were never on the Team aren't added until a grant is next issued to them. Keeping the two in step is left open.

Accepted November 15, 2026. Amended by ADR 0006 the same day: team membership now issues a steward grant, so the people on an Organization's team can work on its record.

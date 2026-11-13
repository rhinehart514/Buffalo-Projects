# Agent skills

What the agents a person works with can do: the Claude Code skills and scripts that live in their folders and repositories. A person lists them with `buffalo skills sync`; their team sees whose agents can do what, and which result column each fills.

## Language

**Agent skill**:
One thing an agent can run, known by its name and one-line description. Only those two (and the result keys it says it posts) are ever sent; its instructions stay on the machine.
_Avoid_: Skill (alone: that is a person's own skill, such as React, kept in `projects/skills`), plugin, tool, automation

**Skill (a person's)**:
A thing a person is good at, such as React or welding. Not an Agent skill. Kept by Projects and the builder record.
_Avoid_: Agent skill

**Source**:
Where an Agent skill was found: `personal` (the person's own skills folders) or `repo:owner/name` (a repository's `.claude/skills`). Each sync replaces one source's whole list.
_Avoid_: Origin, folder

**Result key**:
What an Agent skill says it posts, e.g. `seo`. A Result column on a Project is one key, so a skill that posts it fills that column.
_Avoid_: Output, metric

## Boundaries

- Storage is `builders/{uid}/agentSkills/{source}`, one document per source, owned by `store.ts`. Nothing about how a skill has run is stored: last run, how it went and its trend are derived from Results and hand-offs whose key matches.
- A teammate sees a person's `personal` skills, and a repository's skills only when that repository is one of the projects the person lets the team see.
- A skill's instructions (the body of SKILL.md) are never read by the CLI and never stored.

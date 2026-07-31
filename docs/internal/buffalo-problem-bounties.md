# Buffalo Problem Bounties — Candidate Ecosystem Campaign

Status: historical candidate, parked 2026-07-31. Problem bounties and Project
Drop are not current offers. Do not implement this brief unless repeated needs
from real Open Cohorts sessions produce a new strategy decision.

This is a bounded campaign pattern, not a marketplace, standing product
line, or authorized entity family. It must enter through the same Project
Drop, live-edge, move, outcome, and record loop as builder-originated work.

## Purpose

Buffalo Problem Bounties are small, concrete problems that builders can
pick up and turn into projects.

They are a GTM surface, product input, and ecosystem development
mechanism.

The goal is to create more builders, more projects, and more useful
startup/civic activity.

## Thesis

Many builders need a reason to start.

Many local organizations, startups, and community actors have small
problems worth solving.

Buffalo Projects can connect those two sides without becoming a generic
marketplace.

## Bounty Loop

```text
problem submitted
-> Buffalo Projects tests whether it is ethical and buildable
-> builder opts in through Project Drop
-> live edge and validation path become explicit
-> builder accepts a move
-> work changes
-> submitter returns an outcome
```

## Valid Bounty

A valid bounty is:

- concrete
- locally relevant
- buildable by a student or small team
- scoped enough for progress in days/weeks
- tied to a potential user, mentor, sponsor, or validator
- likely to produce a project/work record

## Invalid Bounty

Avoid bounties that are:

- vague startup ideas
- unpaid labor traps
- pure spec work for a company
- too broad
- not locally relevant
- impossible to validate
- disconnected from builder learning

## Bounty Fields

Suggested fields:

```ts
type ProblemBounty = {
  id: string;
  title: string;
  summary: string;
  sourceType:
    | "startup"
    | "civic"
    | "campus"
    | "community"
    | "sponsor"
    | "founder"
    | "internal";
  sourceName?: string;
  problemStatement: string;
  desiredOutcome?: string;
  suggestedSkills?: string[];
  difficulty?: "starter" | "intermediate" | "advanced";
  timeScope?: "weekend" | "one_week" | "one_month" | "open";
  validationPath?: string;
  reward?: string;
  status: "draft" | "open" | "claimed" | "in_progress" | "shipped" | "closed";
  createdAt: Date;
  updatedAt: Date;
};
```

Do not add this schema until product need is clear.

A public artifact can ship before full persistence.

## Relationship To Work

A bounty should create work records.

Claiming a bounty is less important than shipping against it.

The product should prioritize:

- project created from bounty
- work logged
- update shipped
- validation received
- opportunity routed

## Copy

Good:

- "Build from a real Buffalo problem."
- "Pick a problem. Ship a project. Show the work."
- "Small problems for serious builders."

Bad:

- "Marketplace"
- "Gig board"
- "Freelance jobs"
- "Free labor for startups"

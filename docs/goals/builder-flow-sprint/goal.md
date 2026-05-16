# Builder Flow Sprint

## Objective

Advance the Buffalo Projects builder sprint by validating and executing the proposed P0 plan: clean leftover strategy-doc terminology, activate the six domain templates with domain-smart density diagnostics in the project builder, add one live non-tech project page, and verify the user-facing result.

## Original Request

User provided a detailed codebase research packet and asked to attack next: finish terminology cleanup in strategy docs, activate six domain templates and domain-smart diagnostics in the builder, and drop one live non-tech project page so the landing stops feeling tech-only.

## Intake Summary

- Input shape: `existing_plan`
- Audience: ambitious student builders across majors, plus reviewers evaluating the product's sharpness and trust posture.
- Authority: `requested`
- Proof type: `test`
- Completion proof: repo evidence confirms the plan was validated; strategy docs no longer use legacy proof terminology where it describes the product positioning; builder flow exposes the six domain starters and domain-aware diagnostics; at least one non-tech public project page is live in seeded/example data or the public surface; verification commands pass or any failures are explained with concrete blockers.
- Likely misfire: spending the sprint on broad strategy cleanup or cosmetic copy while the first five-minute builder experience remains unchanged.
- Blind spots considered: internal data-contract names may intentionally retain `proof*`; domain diagnostics may already exist under different names; public example data may be generated from fixtures rather than static pages; verification may require Firebase credentials or a running app; ChatGPT-influenced strategy claims must be tied back to repo evidence.
- Existing plan facts: preserve the user's sequence: terminology cleanup, activate six domain templates plus diagnostics, add one non-tech public project page. Validate against live repo before implementation. Keep public/product language centered on projects rather than legacy proof framing. Do not rename internal contracts just for terminology purity.

## Goal Kind

`existing_plan`

## Current Tranche

Validate the proposed sprint against the live codebase, then complete successive safe verified implementation slices until all three requested outcomes are covered or a specific slice is blocked with evidence.

## Non-Negotiable Constraints

- Use repo evidence as source of truth.
- Do not break internal data contracts such as `proofStatements` or similar fields unless implementation evidence shows they are user-facing terminology.
- Keep edits scoped to strategy docs, builder/template/diagnostic surfaces, and public example data needed for the requested outcomes.
- Preserve existing architecture, route groups, Firebase contracts, tests, and design language.
- Use `projects` language for public/product positioning.
- Follow the workspace AGENTS.md instruction to keep strategic claims auditable.

## Stop Rule

Stop only when a final audit proves the full original outcome is complete.

Do not stop after planning, discovery, or Judge selection if the user asked for working software or automation and a safe Worker task can be activated.

Do not stop after a single verified Worker package when the broader owner outcome still has safe local follow-up work. Advance the board to the next highest-leverage safe Worker package and continue unless a phase, risk, rejected-verification, ambiguity, or final-completion review is due.

Do not create one Worker/Judge pair per repeated file, table, route, or helper. Put repeated same-shape work into one Worker package and review the package as a whole.

## Canonical Board

Machine truth lives at:

`docs/goals/builder-flow-sprint/state.yaml`

If this charter and `state.yaml` disagree, `state.yaml` wins for task status, active task, receipts, verification freshness, and completion truth.

## Run Command

```text
/goal Follow docs/goals/builder-flow-sprint/goal.md.
```

## PM Loop

On every `/goal` continuation:

1. Read this charter.
2. Read `state.yaml`.
3. Run the bundled GoalBuddy update checker when available and mention a newer version without blocking.
4. Re-check the intake: original request, input shape, authority, proof, blind spots, existing plan facts, and likely misfire.
5. Work only on the active board task.
6. Assign Scout, Judge, Worker, or PM according to the task.
7. Write a compact task receipt.
8. Update the board.
9. If safe local work remains, choose the next largest reversible Worker package and continue unless blocked.
10. Review at phase, risk, rejected-verification, ambiguity, or final-completion boundaries; do not review every small Worker by habit.
11. Finish only with a Judge/PM audit receipt that maps receipts and verification back to the original user outcome and records `full_outcome_complete: true`.

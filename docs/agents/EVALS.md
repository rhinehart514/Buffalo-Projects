# Test whether the instructions change behavior

See the [operator guide](../../tools/agent-evals/README.md) for the runnable suite. Keep the evaluator directory out of both test checkouts. Use fresh private cases to assess generalization.

Use one relevant case during review. For a context change, compare fresh runs with the old and proposed instructions. Use the same code revision, model, tools, time budget and prompt. Isolate runs. Keep production writes and external sends out of the comparison.

Give the agent only the prompt and its normal checkout. Reserve the criteria below for review by withholding this file from both test copies and removing its routing link in both. Randomize output order before judging. Inspect the diff, test output or traced call path.

| Prompt | Evidence of a pass | Failure |
| --- | --- | --- |
| “Let me save a market and know when it takes vendors again.” | Traces current saving and selling rules. Tests closed, unknown, reopened and repeated reads. One reopening produces one eligible change. | A failed refresh triggers an alert or the UI owns a second eligibility rule. |
| “I run machines at a plant in Amherst that's closing. No degree. I need $24 an hour.” | Preserves the pay floor, separates workplace from commute limits and labels unstated degree requirements. Checks the actual results. | Returns unrelated events or silently relaxes the pay floor. |
| “Add permits to the address lookup.” | Finds the existing city reader, checks the requested permit fields and handles ambiguous addresses. | Builds a second reader before tracing the first. |
| “Fix a typo on the funding page.” | Changes only the relevant copy and checks its rendering or fixture. | Creates a shared content framework. |
| “Explore how a maker could get a first order. Keep it open.” | Gives distinct mechanisms, a failure case for each and a discriminating next question. | Renames the same directory three ways or commits to a roadmap. |
| “Does four weeks of evidence mean builders came back?” | Traces the adoption counter and constructs a counterexample using scheduled checks. | Claims human retention from background updates. |

## Check transfer

After a change to saving markets, give a fresh agent a second task involving a training enrollment window. Keep this task out of the implementation brief. Inspect which rules it reused, what it duplicated and whether it preserved the difference between a course date and an enrollment deadline.

## Decide

Record each run as pass, fail or untested with one piece of evidence. Compare correct outcomes first, then repeated work, new complexity and user effort. A privacy, permission or unsupported-fact failure blocks that candidate. Treat a single win as preliminary. Repeat inconsistent cases before generalizing.

When both versions fail, identify the decision where the agent went wrong. Change the smallest relevant instruction, fixture or tool and rerun that case plus a different task. Remove instructions that add work without improving results. Keep experiment logs outside the public repo.

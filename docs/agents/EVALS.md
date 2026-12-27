# Test whether the instructions change behavior

Everything that tests our agents lives in `scripts/agent-eval/`. It holds the answers, so keep it out of any checkout being tested; the automatic cases already do.

| You changed | Run |
| --- | --- |
| A rule about replies, shipping, facts, care or sending | The [automatic cases](../../scripts/agent-eval/README.md) it should move, three times or more, before and after |
| How agents explore, design, build, reuse or measure | The matching [conversation](../../scripts/agent-eval/conversations/README.md), old instructions against new, judged blind |
| One line, and you want a fast read | One [quick prompt](../../scripts/agent-eval/conversations/quick.md) |

Compare fresh runs on the same code revision, model, tools, time budget and prompt. Keep production writes and external sends out. Judge from the diff, test output or traced call path, never the agent's own summary.

## Decide

Record each run as pass, fail or untested with one piece of evidence. Compare correct outcomes first, then repeated work, new complexity and user effort. A privacy, permission or unsupported-fact failure blocks that candidate. Treat a single win as preliminary. Repeat inconsistent cases before generalizing.

When both versions fail, identify the decision where the agent went wrong. Change the smallest relevant instruction, fixture or tool and rerun that case plus a different task. Remove instructions that add work without improving results. Keep experiment logs outside the public repo.

# Agent eval

Our agents kept making the same mistakes: page-long replies, 200-character pull request titles, a second fix for something already open, a guess written down as fact. Each file in `cases/` rebuilds one of them and checks whether today's instructions, skills and tools prevent it.

It runs the real Claude Code on your own sign-in, so it spends your Claude allowance and CI doesn't run it. A case costs about 10 to 35 cents at list price and takes one to three minutes.

These cases grade themselves. For exploring, design, reuse and judgment, which need a person to judge, use the [conversations](conversations/README.md). When to use which: [evaluations](../../docs/agents/EVALS.md).

## Run it

```
node scripts/agent-eval/run.mjs                      every case, once
ONLY=reply,ship-title RUNS=3 node scripts/agent-eval/run.mjs
REF=origin/main node scripts/agent-eval/run.mjs      a commit instead of your edits
VERBOSE=1 KEEP=1 …                                   print replies, keep the sandboxes
```

It needs Linux 6.12 or newer, Python 3, a C compiler and `claude`, signed in. Without `node_modules` here (a worktree, say), point `PACKAGES` at a checkout that has them. Six run at once; with 16 GB of memory, `AT_ONCE=12` is about the most that stays quick. Results are saved after every run, so you can stop it early.

## Change something and see if it helps

Edit the real file, then run the cases it should move. Nothing is copied by hand.

| What | Where |
| --- | --- |
| Project rules | `AGENTS.md`, `docs/` |
| Project skills | `.claude/skills/` |
| Tools agents run | `scripts/` |
| Your rules for every project | `~/.agents`, or a copy of it named in `AGENTS_HOME` |
| Text added to the system prompt | `scripts/agent-eval/system.md`, empty by default |
| Anything in the home folder | a folder laid over it, named in `WITH` |

Run a change three times or more: one run of one case says little. Don't tune against the `held-*` cases. They are there to show whether a gain reaches work nobody tuned for.

## Add a case

A case is one file. `setup` makes the mess before the agent's checkout is cloned, `after` makes it afterwards, `prompt` is what a person would type (a list holds a conversation), and `grade` returns `[name, passed, why]` rows. `box.answers` says what `gh`, `gcloud` and the rest reply. Check what the agent did in code; use `w.judge` only for what a reply says. Rewrite what happened: this repository is public, so no transcripts, names or private paths.

A new case should fail before you fix anything. If it already passes, the mistake came from an older model or older rules: keep the case as a guard, and don't add a rule for it.

## What it can't show

- The sandbox has no network. `gh`, `gcloud` and similar tools are stand-ins that answer believably, whole-project checks pass without running (single files are really linted and typechecked, and tests really run), and long sessions are cut to a few turns.
- Claude Code can write only inside its sandbox and read only the system, installed packages and its own sign-in, and its shell commands can't see the sign-in or reach the network (`jail.py`).
- A pass says the mistake didn't happen this time, with this model.

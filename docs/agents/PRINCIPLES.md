# Decisions while building

Use the sections that could change the implementation. Skip the rest.

## Begin where the work already happens

Trace the shortest path from the person's actual entry point to a useful result. Try removing a screen, an account requirement or a repeated question. Keep the step if it protects consent, resolves a material ambiguity or lets someone correct a costly mistake.

If the user asks for a specific feature, deliver it. If a different approach would materially improve the outcome, show the tradeoff before changing scope.

## Make one addition useful in more than one place

Find the closest working example. Follow a fact from its source through the domain rule to its callers. Identify where a second consumer would have to repeat a decision.

- Give the domain one place to decide meaning, freshness, authority and failure behavior.
- Let web, API, agent, embed and background jobs call that decision where applicable. Each can present it differently.
- For a new kind of information, check discovery, saving, monitoring, matching, action and learning. Mark each as inherited, missing or inappropriate. Implement the requested path. Keep gated paths closed.
- When two real cases share a rule, test both against the same implementation. When their rules differ, keep the differences explicit. A single case can stay local.

Example. A market application deadline and a grant deadline can share a reminder scheduler. Each domain decides whether its window is open. A past purchase has no application deadline. Never invent one to make the types line up.

## Let intelligence remove work

Use context the caller is allowed to read. Separate hard constraints from preferences. Show what the system understood when a mistake would matter. Ask the smallest question that changes the answer.

A person's own agent can interpret a messy request. The web path must also work without one. Validate proposed filters against the domain contract. Keep source claims, permission checks and completion rules deterministic. Follow the [repository AI rules](../../AGENTS.md#where-things-live).

## Carry the work through

For a long-running task, identify who can act next, what evidence would change that and when waiting stops being useful. Reuse existing handoffs or saved searches when their semantics fit. Suppress duplicate notifications. Never turn a draft into a send or an opened link into a completed application.

Ask for an outcome only when the answer helps the person choose the next move. Keep it private by default. Reuse elsewhere requires explicit permission, a clear audience and a withdrawal path.

## Prove the leverage

Try a second use without editing the first consumer. Name the decision it inherits and the remaining work. Measure repeated rules removed, steps avoided or time to integrate. File count alone says little. If the shared version adds more decisions for the next developer, simplify it.

Apply this to instructions too. Put a fact in one authoritative place, link to it where a decision happens and test whether a fresh agent acts differently.

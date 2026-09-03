# Anti-slop guide

These rules reject implementation patterns that discard evidence about types, ownership, boundaries, or behavior. The goal is not to satisfy a spelling check. Make the contract clearer, then let lint confirm it.

## Executable owners

- [`.oxlintrc.json`](../../../.oxlintrc.json) enables repository-wide rules.
- [`index.ts`](index.ts) registers the plugin.
- [`rules/`](rules) contains the rule behavior and diagnostics.
- [`scripts/check-anti-slop-baseline.mjs`](../../../scripts/check-anti-slop-baseline.mjs) enforces the ratchet.
- [`.anti-slop-baseline.json`](../../../.anti-slop-baseline.json) records reviewed inherited debt.

This guide explains intent. When prose and execution disagree, inspect the rule and its focused tests, then repair the smallest wrong owner.

## Parse unknown input once

Untrusted data should become a named domain value at the I/O boundary. Do not pass `unknown`, `object`, or an unsafe dictionary through application code and repeatedly inspect its representation.

```ts
// Bad: representation checks leak beyond the request boundary.
function saveProject(value: unknown) {
  if (typeof value === "object" && value !== null) {
    return repository.save(Reflect.get(value, "project"));
  }
}

// Good: one parser establishes the contract.
const command = saveProjectCommandSchema.parse(await request.json());
await saveProject(command);
```

Prefer schema-derived or owner-provided input and output types. Use typed property access and direct typed calls instead of `Reflect.get` or `Reflect.apply`. Relevant rules:

- [`no-unknown-parameters`](rules/no-unknown-parameters.ts), [`no-unknown-returns`](rules/no-unknown-returns.ts), and [`no-unknown-type-aliases`](rules/no-unknown-type-aliases.ts)
- [`no-object-parameters`](rules/no-object-parameters.ts) and [`no-unsafe-dictionary-type`](rules/no-unsafe-dictionary-type.ts)
- [`no-runtime-typeof`](rules/no-runtime-typeof.ts), [`no-reflect-get`](rules/no-reflect-get.ts), and [`no-reflect-apply`](rules/no-reflect-apply.ts)

The parser itself is the rare legitimate `unknown` seam. Keep the exception on that line and explain the invariant it establishes:

```ts
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- HTTP JSON is untrusted; this schema establishes SaveProjectCommand.
function parseSaveProjectCommand(value: unknown): SaveProjectCommand {
  return saveProjectCommandSchema.parse(value);
}
```

Do not hide `unknown` behind an alias or return it for another layer to interpret.

## Preserve type evidence

Inference, `satisfies`, discriminated unions, and schema output preserve more evidence than broad annotations followed by assertions.

```ts
// Bad: widen, then recreate knowledge with assertions.
const kind: string = "project";
const project = payload as unknown as Project;

// Good: retain the literal and validate the owned contract.
const kind = "project" as const;
const project = projectSchema.parse(payload);
const summary = { kind, project } satisfies ProjectSummary;
```

Relevant rules are [`no-known-value-widening`](rules/no-known-value-widening.ts), [`no-chained-type-assertions`](rules/no-chained-type-assertions.ts), and [`no-widen-then-assert`](rules/no-widen-then-assert.ts).

When a single assertion is unavoidable, place a `SAFETY:` comment immediately before the assertion or its containing statement and state the checked invariant. “TypeScript cannot infer this” is not an invariant. See [`require-safety-comment-for-type-assertion`](rules/require-safety-comment-for-type-assertion.ts).

## Test through owned seams

Module mocks replace more behavior than a test usually understands. Inject the dependency the unit owns and supply a faithful implementation.

```ts
// Bad
vi.mock("@/projects/repository");

// Good
const repository: ProjectRepository = new InMemoryProjectRepository();
const service = createProjectService({ repository });
```

See [`no-module-mocking`](rules/no-module-mocking.ts).

## Construct objects explicitly

Do not hide omission behind a conditional empty-object spread. Start with the stable object, then add an optional property when the condition is true.

```ts
// Bad
const result = { id, ...(note ? { note } : {}) };

// Good
const result: Result = { id };
if (note) result.note = note;
```

See [`no-conditional-empty-object-spread`](rules/no-conditional-empty-object-spread.ts).

## Name the domain role

Names should say what a value means or who owns it, not merely that it has a structural “shape.”

```ts
// Bad
interface ProjectShape {}

// Good
interface ProjectRecord {}
```

See [`no-shape-in-symbol-names`](rules/no-shape-in-symbol-names.ts).

## Baseline and exception policy

The baseline is an allowlist of inherited debt, not a budget for new debt. Removing one finding does not authorize a different finding. A durable ratchet identifies a finding by rule, repository-relative file, normalized source context, diagnostic data, and occurrence count; removals pass, while new identities and extra duplicates fail even when totals stay flat.

Suppressions are exceptions, not invisible fixes. Keep them line-scoped, name only the necessary rule, and include the boundary or invariant that makes the code safe. Broad disables, missing reasons, and new suppression fingerprints should fail review. Do not update the baseline during routine implementation. An explicit update is reserved for reviewed debt whose owner and reason are understood.

Run `pnpm lint:anti-slop` early enough to improve the design, then run the repository check required by the root [`AGENTS.md`](../../../AGENTS.md).

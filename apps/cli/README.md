# @buffalo/cli

Local-first Buffalo project tools.

The CLI treats `project.md` as the local source of truth and syncs only when the
user explicitly runs `buffalo push` or `buffalo pull`. Hosted state is accessed
through repository-style HTTP endpoints, never direct Firestore calls.

## v0.1 Commands

- `buffalo init`
- `buffalo login`
- `buffalo config`
- `buffalo capture`
- `buffalo add evidence <file-or-url>`
- `buffalo add milestone "<title>"`
- `buffalo lint`
- `buffalo preview`
- `buffalo diff`
- `buffalo push`
- `buffalo pull`
- `buffalo status`
- `buffalo examples <type>`
- `buffalo new --from <example-id>`
- `buffalo ci`

Every command supports `--json` for agent-friendly output.

## Local Verification

```bash
pnpm --filter @buffalo/cli typecheck
```

Do not make this package depend on Next.js route handlers or Firebase admin
credentials.

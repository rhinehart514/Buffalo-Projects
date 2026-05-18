# @buffalo/projectmd

Serializes a Buffalo project into a copyable `project.md` artifact.

This package supports the durable-home promise: users should be able to carry
their project record outside the hosted app.

## Owns

- Stable project markdown rendering helpers.
- Forgiving local Markdown profile parsing for CLI linting.
- Project markdown filenames.
- Future parser/serializer compatibility rules.

## Next Extraction

`apps/web/src/lib/proofExport.ts` still contains web-local export helpers. The
next cleanup pass should move the shared project export path onto this package
and leave web-only UI wrappers in the app.

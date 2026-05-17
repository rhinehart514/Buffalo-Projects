# @buffalo/schema

Portable Zod schemas and TypeScript types for Buffalo project data.

This package is the first piece of the durable artifact contract. It should stay
small, dependency-light, and framework-free.

## Owns

- `Project`, `Profile`, and `Vouch` schemas.
- Shared enums for project category, stage, privacy, and roles.
- Types consumed by `@buffalo/projectmd`, `@buffalo/density`, and future tools.

## Does Not Own

- Firestore persistence details.
- Next.js route behavior.
- React component props that are only used by the web app.

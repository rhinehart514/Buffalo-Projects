# Specs Index

The specs are implementation references, not the first place to start. Use the
current runbooks first:

- [Development Guide](../DEVELOPMENT_GUIDE.md) for local setup and commands
- [Architecture](../ARCHITECTURE.md) for app/package boundaries
- [Deployment](../DEPLOYMENT.md) for production operations
- [Testing Guide](../TESTING.md) for current test commands and layout
- [Product Docs](../product/README.md) for current product direction

## Status

| Area | Status | Use it for |
| --- | --- | --- |
| [backend](./backend/00-README.md) | Reference, partially aspirational | Data model, API, service, and agent design context |
| [infrastructure](./infrastructure/00-README.md) | Reference, partially aspirational | Environment, CI, Firebase, secrets, and monitoring plans |

## Archived Spec Families

| Area | Status | Use it for |
| --- | --- | --- |
| [mobile/PWA](../archived/specs/mobile/00-README.md) | Archived deferred reference | PWA/mobile ideas that should not override the current app IA |
| [backend deferred](../archived/specs/backend/README.md) | Archived deferred reference | Partner, verifier, matcher, and federation plans |
| [testing](../archived/specs/testing/00-README.md) | Archived reference | Broad testing strategy ideas after checking the current testing guide |

## Cleanup Rule

Specs may mention future routes, deferred partner/operator surfaces, or legacy
terms such as `dashboard`. Before implementing from a spec, verify the current
route and package layout in `apps/web`, `packages`, and the docs listed above.

If a spec family is clearly not part of the current product wedge, archive it
under `docs/archived/specs/` and link it from this page.

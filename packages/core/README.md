# @buffalo/core

Core ports and service interfaces for Buffalo.

This package defines boundaries. It should describe what services need without
knowing whether data comes from Firebase, an emulator, in-memory tests, or a
future CLI file.

## Owns

- Repository interfaces.
- Service interface types.
- Cross-runtime contracts.

## Does Not Own

- Firebase SDK calls.
- Next.js request/response handling.
- React state.

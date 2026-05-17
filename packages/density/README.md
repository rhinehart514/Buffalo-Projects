# @buffalo/density

Pure project-density scoring.

This package should remain database-free and UI-free. The web app, a future CLI,
and a future MCP surface should be able to call the same scoring function.

## Owns

- `scoreProjectDensity(project)`.
- Density report shape: score, strengths, and gaps.
- Transparent, deterministic rubric logic.

## Does Not Own

- User-facing copy around scores.
- Persistence of score snapshots.
- Analytics or notification behavior.

# Buffalo Projects composition primitives

These primitives own stable spatial relationships. Interactive behavior remains in `src/components/ui`.

They are not a universal application shell. Route-group layouts own providers, navigation, footers, authentication boundaries, and persistent product chrome. Use these primitives inside a surface when the spatial relationship itself is reusable.

- `Field`: top-level operating canvas. Children are usually one `Rail`, one primary `Frame`, and optionally one `Inspector`. It becomes rail + frame at tablet widths and a single frame above bottom navigation on mobile. Do not use it as a decorative page wrapper.
- `Rail`: persistent navigation, sequence, or status on a field edge. Children must be navigable items or meaningful status. On mobile it becomes the bottom edge. Do not use it for unrelated utility links.
- `Frame`: the primary bounded region in which the page's object or result lives. It owns no card treatment. Do not use it to wrap every section.
- `Viewport`: a responsive preview or working window with its own container-query context. Children are a specimen or spatial object. Do not use it for ordinary prose.
- `Inspector`: contextual facts and controls for the selected object. It is persistent on wide screens and must be represented by an accessible overlay on narrower screens. Do not use it for global navigation or unrelated promotion.
- `Inset`: a deliberately readable measure inside a larger field. It may contain prose or a compact group. Do not use it to restore a centered max-width container everywhere.
- `Signal`: selection, connection, progress, or live activity. It must carry written meaning and use the active semantic color. Do not use it as decoration.

All landmarks require accessible names when their visible heading is insufficient. The mobile overlay must restore focus to its trigger. Status cannot rely on `Signal` color alone.

The current public Map uses `Field`, `Rail`, and `Inspector`, then applies Map-specific full-viewport geometry through `data-bp-map-*` attributes in `src/styles/buffalo-foundation.css`. The separate `/`, `/jobs`, and `/events` pages share this composition through the `(map)` route group. Public reading pages, focused Job and Event details, and the inherited workspace do not need to imitate it.

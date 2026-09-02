# Buffalo Projects fonts

The web app uses General Sans for display, interface, and data roles. It is
loaded from Fontshare's official stylesheet API:

`https://api.fontshare.com/v2/css?f[]=general-sans@variable&display=swap`

General Sans is designed by Indian Type Foundry and distributed through
[Fontshare](https://fontshare.com/fonts/general-sans) under the
[ITF Free Font License](https://www.fontshare.com/licenses/itf-ffl). The
license permits personal and commercial web use through Fontshare's API, but
prohibits uploading, redistributing, or self-hosting the font files without
written consent. Do not add a vendored General Sans binary or replace the API
stylesheet with a local `@font-face` rule unless that permission is obtained.

The API stylesheet is intentionally the sole source of the active font. The
legacy Clash Display file remains in this directory for historical
compatibility, but is no longer loaded by any route.

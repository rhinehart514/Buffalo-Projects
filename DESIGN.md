---
version: alpha
name: Buffalo Projects
description: The live, sourced record of Buffalo's builders, companies and opportunities, readable by people and agents.
colors:
  primary: "#0875cf"
  primary-hover: "#0865b3"
  canvas: "#f2f5f7"
  canvas-secondary: "#e7ecf0"
  surface: "#ffffff"
  surface-hover: "#e9eef2"
  surface-pressed: "#dde4ea"
  text: "#0f1b26"
  text-secondary: "#51616e"
  border: "#d6dde3"
  border-hover: "#a3b0bb"
  input: "#748390"
  signal: "#51abf6"
  signal-ink: "#075b9f"
  winter-sky: "#dcecf2"
  success: "#187255"
  warning: "#8f5511"
  error: "#a33737"
  on-primary: "#ffffff"
  instrument-blue: "#1e5be6"
  on-instrument-blue: "#fbfcfd"
  instrument-ink: "#14181c"
typography:
  body:
    fontFamily: "Inter, sans-serif"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Inter, sans-serif"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
  door:
    fontFamily: "Inter, sans-serif"
    fontSize: 16px
    fontWeight: 520
    lineHeight: 24px
  eyebrow:
    fontFamily: "Inter, sans-serif"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.3
  action-large:
    fontFamily: "Inter, sans-serif"
    fontSize: 15px
    fontWeight: 500
    lineHeight: 24px
  display:
    fontFamily: "Inter, sans-serif"
    fontSize: 34px
    fontWeight: 600
    lineHeight: 1.08
  display-narrow:
    fontFamily: "Inter, sans-serif"
    fontSize: 26px
    fontWeight: 600
    lineHeight: 1.08
  meta:
    fontFamily: "Inter, sans-serif"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
  title:
    fontFamily: "Inter, sans-serif"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
  page:
    fontFamily: "Inter, sans-serif"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 40px
rounded:
  tag: 6px
  small: 8px
  control: 12px
  plate: 16px
  frame: 24px
  full: 9999px
spacing:
  unit: 8px
  gutter: 16px
  frame: 24px
elevation:
  control: "0 1px 2px rgb(15 43 74 / 8%)"
  hover: "0 1px 2px rgb(15 43 74 / 8%), 0 4px 16px rgb(15 43 74 / 14%)"
  floating: "0 1px 2px rgb(15 43 74 / 8%), 0 16px 48px rgb(15 43 74 / 16%)"
  overlay: "0 1px 2px rgb(15 43 74 / 8%), 0 32px 96px rgb(15 43 74 / 18%)"
  focus: "0 0 0 3px rgb(81 171 246 / 30%)"
components:
  page:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.text}"
    typography: "{typography.body}"
  plate:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.frame}"
  button:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
  button-hover:
    backgroundColor: "{colors.primary-hover}"
  button-secondary:
    backgroundColor: "{colors.canvas-secondary}"
    rounded: "{rounded.control}"
  button-secondary-hover:
    backgroundColor: "{colors.surface-hover}"
  button-secondary-pressed:
    backgroundColor: "{colors.surface-pressed}"
  field:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.control}"
  field-edge:
    textColor: "{colors.input}"
  field-focus:
    textColor: "{colors.signal}"
  badge:
    textColor: "{colors.text-secondary}"
    typography: "{typography.meta}"
    rounded: "{rounded.tag}"
  avatar:
    rounded: "{rounded.full}"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.plate}"
  card-edge:
    textColor: "{colors.border}"
  card-hover:
    textColor: "{colors.border-hover}"
  menu-item:
    rounded: "{rounded.small}"
  card-label:
    typography: "{typography.eyebrow}"
  button-large:
    typography: "{typography.action-large}"
  display-name:
    typography: "{typography.display}"
  display-name-narrow:
    typography: "{typography.display-narrow}"
  section-heading:
    typography: "{typography.title}"
  page-heading:
    typography: "{typography.page}"
  email-door:
    backgroundColor: "{colors.instrument-blue}"
    textColor: "{colors.on-instrument-blue}"
    typography: "{typography.door}"
    rounded: "{rounded.full}"
  email-door-label:
    textColor: "{colors.instrument-ink}"
  link-signal:
    textColor: "{colors.signal-ink}"
    backgroundColor: "{colors.winter-sky}"
  status-success:
    textColor: "{colors.success}"
  status-warning:
    textColor: "{colors.warning}"
  status-error:
    textColor: "{colors.error}"
---

# Buffalo Projects

## Overview

A person in Buffalo looks up a builder, a company or an opportunity and needs to trust what they read; the off-screen source is a public record, a ledger where every line says who stands behind it and when it was last checked. Values are owned by the token pipeline: `apps/web/src/tokens/source/*.tokens.json` builds `apps/web/src/styles/tokens.generated.css` (`pnpm --filter @buffalo/web tokens:build`). This file mirrors the lake foundation those tokens produce; change a value there first, then here. Rules for composing screens live in `apps/web/DESIGN.md` and the `buffalo-projects-brand` skill.

## Colors

| Token | Role | Never |
| --- | --- | --- |
| `primary` | The one action color: the main move on a screen, focus rings, links that act | A full background, a gradient, decoration |
| `canvas` | The page ground, a cool near-white field | A plate or a card |
| `surface` | A raised white plate that holds one object | The page ground |
| `text` / `text-secondary` | Reading ink / supporting lines and metadata | Disabled states (use opacity on the control) |
| `border` | A field's single edge | Section dividers or hairlines between rows |
| `signal` / `signal-ink` / `winter-sky` | The lake blue as an accent: a selected chip, a live mark | Body text or large fills |
| `success` / `warning` / `error` | Status said as a word in its tone | Dots |
| `instrument-blue` / `on-instrument-blue` / `instrument-ink` | The Frontier Instrument palette (`apps/web/src/tokens/profileInstrument.css`) as the email door and owner surfaces use it. A second blue beside `primary`; reconciling the two is open | New uses on lake surfaces |

## Typography

| Token | Role |
| --- | --- |
| `body` | Reading text |
| `label` | Controls and row names |
| `meta` | Dates, counts, sources |
| `title` | Section names |
| `page` | The one name a page is about |
| `display` / `display-narrow` | `Display size="md"`: a record's name, 34px from `sm`, 26px below |
| `eyebrow` | A card's small label (`Card` header, `PageHeader` eyebrow) |
| `action-large` | `Button size="lg"` |

## Shape and depth

Controls are 40px high with the `control` radius, tags use `tag`, frames use `frame`. Depth is one shadow (`control`, `hover`, `floating`, `overlay`), never a border or a glow.

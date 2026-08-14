# Component reference receipts

These receipts preserve the external interaction evidence behind Buffalo
Components. They do not authorize copying a screen or importing another
product's visual identity. Stable component coverage is exercised in
`/design/components`; `/design` is the directions lab.

## Source-backed Jobs filters

- Reference: [Remote job search filters](https://mobbin.com/screens/1eaeb200-c03d-41cd-9fd3-9065a16610ac)
- Learned: keep high-frequency filters adjacent to search and results; expose
  applied conditions without opening a separate settings surface.
- Buffalo change: source condition and geography are first-class, applied
  filters remain dismissible, and narrow screens retain the same control
  semantics without a permanent sidebar.

## Saved Opportunities

- Reference: [Zillow Favorites](https://mobbin.com/screens/e8873bd6-5cf6-41d2-a92b-55977682d943)
- Learned: a saved object benefits from a dedicated within-context view and a
  reversible action at the object.
- Buffalo change: the explicit action is “Keep privately,” the resulting view
  is “Saved,” and the interface states that saving does not contact an employer,
  apply, expose interest, or imply candidacy.

## Recommendation control

- References: [Pinterest recommendation controls](https://mobbin.com/screens/98ddf2a6-af94-4bbc-850f-ea80ae9263a5),
  [Literal recommendation feedback](https://mobbin.com/screens/4effff01-e806-4f1b-94ee-f5064f558ba9)
- Learned: preference inputs need an explicit privacy statement, and lightweight
  useful/not-useful/uncertain feedback is easier to understand than a score.
- Buffalo change: “Why shown” expands inline with confirmed facts, inferences,
  missing evidence, source condition, and correction. Feedback remains private;
  no fit score, automatic application, contact, ranking, or exposure exists.

## Component recipes

- Sources: shadcn registry recipes for
  [Tabs](https://ui.shadcn.com/docs/components/tabs),
  [Tooltip](https://ui.shadcn.com/docs/components/tooltip),
  [Accordion](https://ui.shadcn.com/docs/components/accordion), and
  [Toggle Group](https://ui.shadcn.com/docs/components/toggle-group); Base UI
  primitives for
  [Tabs](https://base-ui.com/react/components/tabs),
  [Combobox](https://base-ui.com/react/components/combobox),
  [Collapsible](https://base-ui.com/react/components/collapsible), and
  [Tooltip](https://base-ui.com/react/components/tooltip).
- Learned: small composable parts make state and keyboard behavior inspectable;
  tooltips must only supplement an accessible trigger label; a combobox is a
  filterable select, not a generic search field.
- Buffalo change: Base UI remains the behavioral substrate already installed in
  the repository. Recipes are adapted behind Buffalo-owned APIs and expressed
  through the eggshell, ink, cobalt, Geist, spacing, radius, focus, and motion
  tokens. No Radix component packages or default shadcn visual styles were
  added.

## Composition recipes added for the library

- Exact shadcn sources:
  [Item](https://ui.shadcn.com/docs/components/item),
  [Field](https://ui.shadcn.com/docs/components/field),
  [Input Group](https://ui.shadcn.com/docs/components/input-group),
  [Button Group](https://ui.shadcn.com/docs/components/button-group),
  [Drawer](https://ui.shadcn.com/docs/components/drawer), and
  [Typography](https://ui.shadcn.com/docs/components/typography).
- Exact behavioral source:
  [Base UI Drawer](https://base-ui.com/react/components/drawer).
- Learned: Item is a semantic content row rather than a small Card; Field owns
  label, description, validity, and control spacing; input and button groups
  remove doubled seams while preserving individual controls; Drawer needs an
  accessible title, focus containment, dismissal, scroll locking, swipe, and
  virtual-keyboard handling; typesetting belongs in named reusable classes, not
  one-off page values.
- Buffalo change: the recipes are Buffalo-owned React APIs backed by the
  already-installed Base UI behavior. They use square or restrained corners,
  eggshell surfaces, ink hierarchy, cobalt focus/action, Geist Sans, and the
  repository spacing and motion tokens. Drawer uses Base UI instead of adding
  Vaul; every Drawer requires a title. Item remains structurally distinct from
  Card. The typeset layer is limited to reusable text hierarchy and does not
  import shadcn's default visual identity.

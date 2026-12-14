/**
 * The foundations for code that cannot read CSS: email HTML, Open Graph
 * images, the web manifest, map paint and motion. foundations.css is the
 * source; foundations.test.ts fails if a value here drifts from it.
 */
export const FOUNDATIONS = {
  canvas: "#FAFAFB",
  card: "#FFFFFF",
  well: "#F4F4F5",
  hover: "#ECECEE",
  ink: "#09090B",
  ink2: "#52525B",
  ink3: "#71717A",
  glyph: "#3F3F46",
  inverse: "#FFFFFF",
  brand: "#51ABF6",
  brandOn: "#F5F4EF",
  line: "rgba(0, 0, 0, 0.07)",
  lineStrong: "rgba(0, 0, 0, 0.13)",
  action: "#0070F3",
  actionHover: "#0062D1",
  actionPressed: "#0055B8",
  link: "#0066E0",
  live: "#0A84FF",
  liveTint: "rgba(10, 132, 255, 0.08)",
  warn: "#D97706",
  warnInk: "#B45309",
  error: "#DC2626",
  errorInk: "#B91C1C",
  heat0: "#E4E4E7",
} as const;

/** Seconds, for Motion. Mirrors the --duration-* values in foundations.css. */
export const DURATION = {
  micro: 0.12,
  move: 0.16,
  enter: 0.22,
  settle: 0.22,
  exit: 0.12,
} as const;

/** Cubic-bezier control points, for Motion. Mirrors the --ease-* values in
 * foundations.css. There is no ease-in: exits use `out`, only shorter. */
export const EASE = {
  out: [0.23, 1, 0.32, 1],
  inOut: [0.77, 0, 0.175, 1],
  gentle: [0.22, 1, 0.36, 1],
} as const;

/** Map tile paint. Cartography belongs to the map, not the product system:
 * land and water stay quiet so the blue marks read first. Not mirrored in
 * foundations.css because no page element uses these colors. */
export const CARTOGRAPHY = {
  land: FOUNDATIONS.canvas,
  water: "#DCECF2",
  park: "#DCEBD5",
  building: "#E5DDD1",
  road: "#CCC8BF",
  boundary: "#B7C6CE",
  label: "#465C6D",
  halo: FOUNDATIONS.canvas,
} as const;

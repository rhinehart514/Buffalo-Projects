/**
 * The foundations for code that cannot read CSS: email HTML, Open Graph
 * images, the web manifest, map paint and motion. foundations.css is the
 * source; foundations.test.ts fails if a value here drifts from it.
 */
export const FOUNDATIONS = {
  canvas: "#FFFFFF",
  card: "#F5F9FF",
  well: "#F5F9FF",
  hover: "#E6EFFE",
  ink: "#0A1533",
  ink2: "#53607F",
  ink3: "#5C6A88",
  glyph: "#33456D",
  /** The top of the night (--sky-blue-17): the phone's top bar. */
  night: "#030D2B",
  inverse: "#FFFFFF",
  brand: "#51ABF6",
  brandOn: "#F5F4EF",
  line: "#DBE6F8",
  lineStrong: "#B9CDF0",
  action: "#0070F3",
  actionHover: "#0062D1",
  actionPressed: "#0055B8",
  link: "#0A4FC4",
  live: "#0A84FF",
  liveTint: "#E8F2FF",
  warn: "#D97706",
  warnInk: "#B45309",
  error: "#DC2626",
  errorInk: "#B91C1C",
  heat0: "#E6EFFE",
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

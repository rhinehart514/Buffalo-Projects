/**
 * The foundations for code that cannot read CSS: email HTML, Open Graph
 * images, the web manifest, map paint and motion. foundations.css is the
 * source; foundations.test.ts fails if a value here drifts from it.
 */
export const FOUNDATIONS = {
  canvas: "#F9FAFC",
  card: "#FFFFFF",
  well: "#F2F5F7",
  hover: "#EAEEF1",
  ink: "#10171D",
  ink2: "#46515B",
  ink3: "#626D78",
  inverse: "#FFFFFF",
  brand: "#51ABF6",
  brandOn: "#F5F4EF",
  line: "rgba(10, 23, 35, 0.10)",
  lineStrong: "rgba(10, 23, 35, 0.17)",
  action: "#046DCE",
  actionHover: "#0462B9",
  actionPressed: "#0355A6",
  link: "#0462B9",
  live: "#0887EF",
  liveTint: "rgba(8, 135, 239, 0.09)",
  success: "#279F50",
  successInk: "#167337",
  warn: "#C16F03",
  warnInk: "#8C4F02",
  error: "#E6443D",
  errorInk: "#AE2322",
  heat0: "#EAEEF1",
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
  water: "#CDE6F3",
  park: "#D4EED8",
  building: "#E1E6EA",
  road: "#D7DDE3",
  boundary: "#B9C2CA",
  label: "#46515B",
  halo: FOUNDATIONS.canvas,
} as const;

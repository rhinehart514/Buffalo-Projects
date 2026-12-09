/**
 * Icon - the product's own line icons, one component for every drawn glyph.
 *
 * Every glyph sits on a 24 grid. Paths follow Lucide (ISC). Vendor icons
 * (Phosphor) stay behind `@/icons`; anything drawn by hand is an entry here,
 * never an inline `<svg>` beside the feature that needs it.
 */

const ICONS = {
  search: ["M21 21l-4.3-4.3", "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z"],
  plus: ["M5 12h14", "M12 5v14"],
  check: ["M20 6 9 17l-5-5"],
  minus: ["M5 12h14"],
  lock: [
    "M7 11V7a5 5 0 0 1 10 0v4",
    "M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z",
  ],
  chevronDown: ["m6 9 6 6 6-6"],
  chevronRight: ["m9 18 6-6-6-6"],
  chevronLeft: ["m15 18-6-6 6-6"],
  external: [
    "M15 3h6v6",
    "M10 14 21 3",
    "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",
  ],
  eyeOff: [
    "M10.7 5.1A10.7 10.7 0 0 1 12 5c7 0 10 7 10 7a13.2 13.2 0 0 1-1.7 2.7",
    "M6.6 6.6A13.5 13.5 0 0 0 2 12s3 7 10 7a9.7 9.7 0 0 0 5.4-1.6",
    "M14.1 14.1a3 3 0 1 1-4.2-4.2",
    "m2 2 20 20",
  ],
  link: [
    "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.8 1.7",
    "M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7",
  ],
  x: ["M18 6 6 18", "m6 6 12 12"],
} as const;

/**
 * Glyphs with a part that can take a soft fill (a current destination).
 * The fill part is drawn first and marked `data-fill`.
 */
const FILLED = {
  // A calendar: home opens on the week.
  calendar: {
    fill: "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
    rest: ["M16 2v4", "M8 2v4", "M3 10h18"],
  },
  team: {
    fill: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
    rest: [
      "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",
      "M22 21v-2a4 4 0 0 0-3-3.87",
      "M16 3.13a4 4 0 0 1 0 7.75",
    ],
  },
} as const;

/**
 * Glyphs drawn on their own small grid and painted by the stylesheet around
 * them (the chat surface, an agent's cursor on the canvas): the stroke and
 * fill scale with the glyph.
 */
const SCALED = {
  send: { viewBox: "0 0 20 20", paths: ["M10 15.5v-11M5.5 9 10 4.5 14.5 9"] },
  out: { viewBox: "0 0 16 16", paths: ["M5 11 11 5M6 5h5v5"] },
  forward: { viewBox: "0 0 16 16", paths: ["M3.5 8h9M9 4.5 12.5 8 9 11.5"] },
  pointer: { viewBox: "0 0 16 16", paths: ["M1 1 14 6 8 8 6 14Z"] },
} as const;

export type IconName =
  | keyof typeof ICONS
  | keyof typeof FILLED
  | keyof typeof SCALED;

/**
 * The stroke in screen pixels, whatever the size: it tracks the weight of
 * the words beside it. Medium (2) beside 500 text, the default; regular
 * (1.5) beside 400 text, such as a note or what you type.
 */
const STROKE = { regular: 1.5, medium: 2 } as const;

function isFilled(name: IconName): name is keyof typeof FILLED {
  return name in FILLED;
}

function isScaled(name: IconName): name is keyof typeof SCALED {
  return name in SCALED;
}

/**
 * Sizes sit on one grid: 12 beside small words, 14 in a 32-high control, 16
 * in a 40-high one, 20 in the dock.
 */
export function Icon({
  name,
  size = 16,
  weight = "medium",
  className,
}: {
  name: IconName;
  size?: 12 | 14 | 16 | 18 | 20;
  weight?: keyof typeof STROKE;
  className?: string | undefined;
}) {
  if (isScaled(name)) {
    return (
      <svg className={className} viewBox={SCALED[name].viewBox} aria-hidden>
        {SCALED[name].paths.map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    );
  }
  const paths = isFilled(name) ? FILLED[name].rest : ICONS[name];
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={STROKE[weight]}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {isFilled(name) ? (
        <path
          data-fill=""
          d={FILLED[name].fill}
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
      {paths.map((d) => (
        <path key={d} d={d} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

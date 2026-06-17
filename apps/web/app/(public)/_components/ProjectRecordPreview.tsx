import { BadgeCheck, Check, FileText, LayoutGrid } from "lucide-react";

/**
 * ProjectRecordPreview — the floating "Project record" card on the landing's
 * right, the concrete picture of what the composer produces: a draft record
 * with your work organised, ready for detail and a vouch.
 *
 * Presentational only (no real data, no fabrication of metrics) — it's an
 * illustration of the object, the same way the reference mockup shows it. Glass
 * lives here legitimately: this is floating chrome over the hero scene (the
 * Material register), not a content surface, so the chrome-only glass rule in
 * PRIMITIVES.md is honored. The one rationed blue is the "Draft" status and the
 * single completed check — live/active signal, nothing else.
 */

const CHECKLIST: {
  icon: typeof LayoutGrid;
  label: string;
  done: boolean;
}[] = [
  { icon: LayoutGrid, label: "Your work, organised", done: true },
  { icon: FileText, label: "Add details and context", done: false },
  { icon: BadgeCheck, label: "Share or request a vouch", done: false },
];

/* Bespoke dusk-scene art tones — they echo the painting and intentionally do
   not map to semantic design tokens (same sanctioned carve-out as
   PixelDuskCover / BuffaloDuskBackdrop / TheField). */
/* eslint-disable no-restricted-syntax */
const ART = {
  sky: ["#1a2238", "#3c3350", "#9a5c45", "#241d33"],
  towerA: "#0e1326",
  towerB: "#11182e",
  windowLight: "#ffc878",
  mass: "#0b1022",
  thumbs: ["#243049", "#3a2f49", "#2a3a4a"],
} as const;
/* eslint-enable no-restricted-syntax */

/** A tiny stylized building, echoing the dusk scene — the record's "cover". */
function ThumbScene() {
  return (
    <svg
      viewBox="0 0 320 150"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      aria-hidden
    >
      <defs>
        <linearGradient id="thumbSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={ART.sky[0]} />
          <stop offset="55%" stopColor={ART.sky[1]} />
          <stop offset="78%" stopColor={ART.sky[2]} />
          <stop offset="100%" stopColor={ART.sky[3]} />
        </linearGradient>
      </defs>
      <rect width="320" height="150" fill="url(#thumbSky)" />
      {/* glass tower */}
      <rect
        x="120"
        y="34"
        width="92"
        height="116"
        fill={ART.towerA}
        opacity="0.92"
      />
      <rect
        x="150"
        y="20"
        width="44"
        height="130"
        fill={ART.towerB}
        opacity="0.95"
      />
      {/* warm windows */}
      <g fill={ART.windowLight}>
        {Array.from({ length: 6 }).map((_, r) =>
          Array.from({ length: 4 }).map((_, c) => (
            <rect
              key={`${r}-${c}`}
              x={128 + c * 18}
              y={46 + r * 16}
              width={7}
              height={9}
              opacity={(r + c) % 3 === 0 ? 0.9 : 0.45}
            />
          )),
        )}
      </g>
      {/* side masses */}
      <rect x="0" y="64" width="96" height="86" fill={ART.mass} />
      <rect x="232" y="58" width="88" height="92" fill={ART.mass} />
    </svg>
  );
}

export function ProjectRecordPreview() {
  return (
    <div
      className="w-full max-w-[360px] rounded-[1.4rem] border border-white/12 bg-white/[0.055] p-4 text-left shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_30px_80px_-30px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
      style={{ WebkitBackdropFilter: "blur(28px)" }}
    >
      {/* header */}
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-semibold tracking-tight text-white">
          Project record
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2F73F0]/30 bg-[#2F73F0]/12 px-2 py-0.5 text-[11px] font-medium text-[#9dc0ff]">
          <span className="size-1.5 rounded-full bg-success" />
          Draft
        </span>
      </div>

      {/* cover + skeleton lines */}
      <div className="mt-3.5 flex gap-3">
        <div className="h-[84px] w-[132px] shrink-0 overflow-hidden rounded-xl ring-1 ring-white/10">
          <ThumbScene />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-2 pt-1">
          <span className="h-2 w-full rounded-full bg-white/16" />
          <span className="h-2 w-[82%] rounded-full bg-white/12" />
          <span className="h-2 w-[64%] rounded-full bg-white/10" />
          <span className="mt-1 h-2 w-[40%] rounded-full bg-white/[0.07]" />
        </div>
      </div>

      {/* thumbnail strip + overflow count */}
      <div className="mt-3 flex items-center gap-2">
        {ART.thumbs.map((c, i) => (
          <div
            key={i}
            className="h-9 w-12 rounded-lg ring-1 ring-white/10"
            style={{ backgroundColor: c }}
          />
        ))}
        <div className="grid h-9 w-12 place-items-center rounded-lg bg-white/[0.06] text-[12px] font-medium text-white/70 ring-1 ring-white/10">
          +3
        </div>
      </div>

      {/* checklist */}
      <div className="mt-4 flex flex-col gap-1 border-t border-white/8 pt-3">
        {CHECKLIST.map(({ icon: Icon, label, done }) => (
          <div key={label} className="flex items-center gap-3 py-1.5">
            <span
              className={
                done
                  ? "grid size-7 shrink-0 place-items-center rounded-lg bg-[#2F73F0]/15 text-[#7fa9f7] ring-1 ring-[#2F73F0]/25"
                  : "grid size-7 shrink-0 place-items-center rounded-lg bg-white/[0.05] text-white/55 ring-1 ring-white/10"
              }
            >
              <Icon className="size-3.5" strokeWidth={1.9} aria-hidden />
            </span>
            <span
              className={
                done
                  ? "flex-1 text-[13px] font-medium text-white"
                  : "flex-1 text-[13px] text-white/65"
              }
            >
              {label}
            </span>
            {done ? (
              <Check
                className="size-4 text-[#7fa9f7]"
                strokeWidth={2.4}
                aria-hidden
              />
            ) : (
              <span className="size-4 rounded-full border border-white/20" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * DarkFilmBackdrop — the landing hero's atmosphere.
 *
 * Replaces the literal Buffalo-at-dusk painting (which read as an obvious
 * pasted picture and fought the product). This is NOT an image: it is a
 * generated dark-film register built from the design tokens —
 *
 *   1. a deep filmic base (the sanctioned dusk-navy art tone, kept so the hero
 *      keeps the dark cinematic soul the painting had),
 *   2. one rationed-blue light source behind the record (the SAME technique
 *      RecordBento uses for its atmospheric light — `hsl(var(--success))`, the
 *      brand blue — so the hero and the record card share one light),
 *   3. fine film grain (the texture that makes it read as a graded surface, not
 *      a screenshot or a stock photo), and
 *   4. a vignette + the legibility scrims the hero copy / nav / strip sit on.
 *
 * Pure presentational, `aria-hidden`, pointer-events-none, no animation — so it
 * is reduced-motion-safe by construction and never delays comprehension.
 */

// Sanctioned bespoke art tone — the dusk navy the dark-film base is graded to.
// Same carve-out as PixelReveal / the retired BuffaloDuskBackdrop: an art layer,
// not a semantic surface, so it does not map to a token. Kept in sync with the
// PixelReveal `fill` so the record materializes out of this exact tone.
// eslint-disable-next-line no-restricted-syntax
export const FILM_BASE = "#080b16";

// Fine fractal-noise grain, tiled. feTurbulence rendered to a rect; encoded as a
// data URI so it costs no network request and no raster asset.
const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='150' height='150'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

export function DarkFilmBackdrop({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className ?? ""}`}
      style={{ backgroundColor: FILM_BASE }}
    >
      {/* (2) rationed-blue light behind the record (right side) — mirrors
          RecordBento's atmospheric light so the card looks lit, not pasted. */}
      <div className="absolute inset-0 bg-[radial-gradient(48%_55%_at_72%_20%,hsl(var(--success)/0.18),transparent_72%)]" />
      {/* a second, dim cool wash bottom-left for depth */}
      <div className="absolute inset-0 bg-[radial-gradient(60%_55%_at_6%_100%,hsl(var(--foreground)/0.05),transparent_70%)]" />

      {/* (3) film grain — the texture that reads as a graded surface */}
      <div
        className="absolute inset-0 opacity-[0.05] mix-blend-soft-light"
        style={{ backgroundImage: GRAIN, backgroundSize: "150px 150px" }}
      />

      {/* (4) vignette — darken the edges, filmic focus toward the center-right */}
      <div className="absolute inset-0 bg-[radial-gradient(125%_125%_at_55%_28%,transparent_52%,rgb(0_0_0/0.55)_100%)]" />

      {/* legibility scrims — left (hero copy), top (nav), bottom (strip). */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(100deg, rgba(4,6,16,0.72) 0%, rgba(4,6,16,0.34) 30%, transparent 62%)",
        }}
      />
      <div
        className="absolute inset-x-0 top-0 h-24"
        style={{
          backgroundImage:
            "linear-gradient(to bottom, rgba(4,6,16,0.6), transparent)",
        }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-40"
        style={{
          backgroundImage:
            "linear-gradient(to top, rgba(4,6,14,0.7), transparent)",
        }}
      />
    </div>
  );
}

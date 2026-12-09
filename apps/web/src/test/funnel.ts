// Vitest adapter for the canvas faces: the font loader only runs inside
// Next's compiler, so tests get stand-ins with the same shape.
export const funnelDisplay = {
  className: "funnel-display",
  variable: "font-funnel-display",
};
export const funnelSans = {
  className: "funnel-sans",
  variable: "font-funnel-sans",
};
export const geistMono = {
  className: "geist-mono",
  variable: "font-geist-mono",
};
export const canvasFonts =
  "font-funnel-display font-funnel-sans font-geist-mono";

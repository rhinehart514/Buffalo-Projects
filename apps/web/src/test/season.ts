// Vitest adapter for the holiday card's faces: the font loader only runs
// inside Next's compiler, so tests get stand-ins with the same shape.
export const yellowtail = {
  className: "yellowtail",
  variable: "font-season-script",
};
export const caveat = { className: "caveat", variable: "font-season-hand" };
export const seasonFonts = "font-season-script font-season-hand";

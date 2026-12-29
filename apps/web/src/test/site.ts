// Vitest adapter for the site's faces: the font loader only runs inside
// Next's compiler, so tests get stand-ins with the same shape.
export const geist = { className: "geist", variable: "font-geist" };
export const geistMono = {
  className: "geist-mono",
  variable: "font-geist-mono",
};
export const siteFonts = "font-geist font-geist-mono";

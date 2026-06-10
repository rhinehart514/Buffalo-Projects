// Curated themes for the public record. Autonomy over tone without a color
// picker — every option is pre-designed and stays inside the DESIGN.md POV
// (flat, dark-family, restrained; brand blue accent kept identical across all
// three; no gradients, no decorative color). Applied as scoped CSS-variable
// overrides on the profile wrapper (see globals.css `[data-profile-theme]`), so
// a theme never leaks into the rest of the app.

export const PROFILE_THEMES = ["midnight", "graphite", "indigo"] as const;

export type ProfileTheme = (typeof PROFILE_THEMES)[number];

export const DEFAULT_PROFILE_THEME: ProfileTheme = "midnight";

export const PROFILE_THEME_LABELS: Record<ProfileTheme, string> = {
  midnight: "Midnight",
  graphite: "Graphite",
  indigo: "Indigo",
};

// A representative surface swatch (HSL, matching the CSS token) for the picker.
export const PROFILE_THEME_SWATCH: Record<ProfileTheme, string> = {
  midnight: "hsl(220 2% 9%)",
  graphite: "hsl(0 0% 11%)",
  indigo: "hsl(222 24% 11%)",
};

export function isProfileTheme(value: unknown): value is ProfileTheme {
  return (
    typeof value === "string" &&
    (PROFILE_THEMES as readonly string[]).includes(value)
  );
}

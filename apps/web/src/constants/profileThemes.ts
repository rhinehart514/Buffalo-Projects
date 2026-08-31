// Curated themes for the public record. Autonomy over tone without a color
// picker — every option is pre-designed and stays inside the product POV
// (flat, dark-family, restrained; brand blue accent kept identical across all
// three; no gradients, no decorative color). Applied as scoped CSS-variable
// overrides on the profile wrapper (see globals.css `[data-profile-theme]`), so
// a theme never leaks into the rest of the app.

export const PROFILE_THEMES = ["midnight", "graphite", "indigo"] as const;

export type ProfileTheme = (typeof PROFILE_THEMES)[number];

export const DEFAULT_PROFILE_THEME: ProfileTheme = "midnight";

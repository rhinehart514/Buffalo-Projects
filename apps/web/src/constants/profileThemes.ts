// Curated themes for the public record. Autonomy over tone without a color
// picker — every option is pre-designed and stays inside the DESIGN.md POV
// (flat, dark-family, restrained; brand blue accent kept identical across all
// three; no gradients, no decorative color). Applied as scoped CSS-variable
// overrides on the profile wrapper (see globals.css `[data-profile-theme]`), so
// a theme never leaks into the rest of the app.

import { GENERATED_RAMPS } from "@/tokens/generated/colors";

export const PROFILE_THEMES = ["midnight", "graphite", "indigo"] as const;

export type ProfileTheme = (typeof PROFILE_THEMES)[number];

export const DEFAULT_PROFILE_THEME: ProfileTheme = "midnight";

export const PROFILE_THEME_LABELS: Record<ProfileTheme, string> = {
  midnight: "Midnight",
  graphite: "Graphite",
  indigo: "Indigo",
};

// A representative surface swatch (the card step) for the picker — single-
// sourced from the generated ramps so it can never drift from the theme.
export const PROFILE_THEME_SWATCH: Record<ProfileTheme, string> = {
  midnight: GENERATED_RAMPS.neutral[100],
  graphite: GENERATED_RAMPS.graphite[100],
  indigo: GENERATED_RAMPS.indigo[100],
};

export function isProfileTheme(value: unknown): value is ProfileTheme {
  return (
    typeof value === "string" &&
    (PROFILE_THEMES as readonly string[]).includes(value)
  );
}

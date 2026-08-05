import { BACKGROUND, BORDER, TEXT } from "@/tokens";

export const OG_THEME = {
  background: {
    fallback: `linear-gradient(135deg, ${BACKGROUND.surface.base} 0%, ${BACKGROUND.surface.secondary} 55%, ${BACKGROUND.surface.base} 100%)`,
    profile: `linear-gradient(135deg, ${BACKGROUND.surface.base} 0%, ${BACKGROUND.surface.secondary} 50%, ${BACKGROUND.surface.base} 100%)`,
  },
  text: {
    primary: TEXT.primary,
    secondary: TEXT.secondary,
    tertiary: TEXT.tertiary,
  },
  surface: {
    base: BACKGROUND.surface.base,
    elevated: BACKGROUND.surface.elevated,
    strong: BACKGROUND.surface.secondary,
    border: BORDER.default,
    borderStrong: BORDER.strong,
    accent: BACKGROUND.primary.subtle,
    accentBorder: BORDER.interactive.focus,
    accentText: TEXT.link.hover,
  },
  card: {
    border: BORDER.subtle,
    shadow: "0 8px 40px rgba(0, 0, 0, 0.1)",
  },
} as const;

import { BACKGROUND, BORDER, CARD, TEXT } from "@/tokens";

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
    glass: BACKGROUND.glass.fill,
    glassElevated: BACKGROUND.glass.fillElevated,
    glassStrong: BACKGROUND.glass.fillStrong,
    border: BORDER.glass.default,
    borderStrong: BACKGROUND.glass.borderStrong,
    accent: BACKGROUND.primary.subtle,
    accentBorder: BACKGROUND.glass.accentBorder,
    accentText: TEXT.link.hover,
  },
  card: {
    border: BORDER.subtle,
    shadow: CARD.glass.shadow,
  },
} as const;

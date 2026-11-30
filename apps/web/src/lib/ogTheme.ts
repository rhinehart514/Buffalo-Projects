import { FOUNDATIONS } from "@/tokens/foundations";

export const OG_THEME = {
  background: {
    fallback: `linear-gradient(135deg, ${FOUNDATIONS.canvas} 0%, ${FOUNDATIONS.well} 55%, ${FOUNDATIONS.canvas} 100%)`,
    profile: `linear-gradient(135deg, ${FOUNDATIONS.canvas} 0%, ${FOUNDATIONS.well} 50%, ${FOUNDATIONS.canvas} 100%)`,
  },
  text: {
    primary: FOUNDATIONS.ink,
    secondary: FOUNDATIONS.ink2,
    tertiary: FOUNDATIONS.ink3,
  },
  surface: {
    base: FOUNDATIONS.canvas,
    elevated: FOUNDATIONS.card,
    strong: FOUNDATIONS.well,
    border: FOUNDATIONS.line,
    borderStrong: FOUNDATIONS.lineStrong,
    accent: FOUNDATIONS.liveTint,
    accentBorder: FOUNDATIONS.live,
    accentText: FOUNDATIONS.link,
  },
  card: {
    border: FOUNDATIONS.line,
    shadow: "0 8px 40px rgba(0, 0, 0, 0.1)",
  },
} as const;

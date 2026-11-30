import { FOUNDATIONS } from "./foundations";

/** Email clients cannot read CSS variables, so mail reads the mirror. */
export const EMAIL_THEME = {
  background: FOUNDATIONS.canvas,
  surface: FOUNDATIONS.card,
  surfaceElevated: FOUNDATIONS.card,
  border: FOUNDATIONS.lineStrong,
  divider: FOUNDATIONS.line,
  primary: FOUNDATIONS.action,
  primarySoft: FOUNDATIONS.liveTint,
  warning: FOUNDATIONS.warnInk,
  text: {
    primary: FOUNDATIONS.ink,
    secondary: FOUNDATIONS.ink2,
    tertiary: FOUNDATIONS.ink3,
    inverse: FOUNDATIONS.inverse,
    onPrimary: FOUNDATIONS.inverse,
  },
  radius: {
    sm: "6px",
    md: "8px",
    lg: "10px",
  },
} as const;

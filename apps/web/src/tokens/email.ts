import { BUFFALO_BRAND } from "./brand";

export const EMAIL_THEME = {
  background: "#F5F4EF",
  surface: "#FBFAF6",
  surfaceElevated: "#FFFFFF",
  border: "rgba(16,28,47,0.14)",
  divider: "rgba(16,28,47,0.1)",
  primary: BUFFALO_BRAND.accent.primary,
  primarySoft: BUFFALO_BRAND.accent.subtle.replaceAll(" ", ""),
  warning: "#9B5D13",
  text: {
    primary: "#101C2F",
    secondary: "#536872",
    tertiary: "#536872",
    inverse: "#101C2F",
    onPrimary: "#102A36",
  },
  radius: {
    sm: "8px",
    md: "12px",
    lg: "8px",
  },
} as const;

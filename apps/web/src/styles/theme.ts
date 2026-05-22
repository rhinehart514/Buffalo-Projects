// Buffalo Projects - compatibility theme export
// Canonical UI tokens live in globals.css, tailwind.config.ts, and src/tokens.
// This object exists for older imports. Prefer semantic CSS variables and
// ui-next primitives for new product surfaces.

export const theme = {
  colors: {
    // Background layers for the evidence workspace
    background: {
      primary: "#111111",
      secondary: "#171717",
      tertiary: "#1F1F1F",
      overlay: "#1a1a1a66", // Modal backgrounds
    },

    // Legacy Buffalo accent scale, neutralized for the current UI system.
    buffalo: {
      50: "#FAFAFA",
      100: "#F5F5F5",
      200: "#E5E5E5",
      300: "#D4D4D4",
      400: "#A3A3A3",
      500: "#737373",
      600: "#525252",
      700: "#404040",
      800: "#262626",
      900: "#171717",
      950: "#0A0A0A",
    },

    // Text hierarchy
    text: {
      primary: "#F5F5F5",
      secondary: "#A3A3A3",
      tertiary: "#737373",
      inverse: "#111111",
      accent: "#F5F5F5",
    },

    // Borders & Dividers
    border: {
      primary: "rgba(255,255,255,0.063)",
      secondary: "rgba(255,255,255,0.04)",
      accent: "#D4D4D4",
      error: "#E85D5D",
      success: "#5CB85C",
    },

    // Status colors
    status: {
      success: {
        background: "rgba(92,184,92,0.1)",
        border: "rgba(92,184,92,0.3)",
        text: "#5CB85C",
      },
      warning: {
        background: "rgba(245,158,11,0.1)",
        border: "rgba(245,158,11,0.3)",
        text: "#F59E0B",
      },
      error: {
        background: "rgba(232,93,93,0.1)",
        border: "rgba(232,93,93,0.3)",
        text: "#E85D5D",
      },
      info: {
        background: "rgba(255,255,255,0.08)",
        border: "rgba(255,255,255,0.16)",
        text: "#D4D4D4",
      },
    },

    // Workspace-specific colors
    workspace: {
      canvas: "#111111",
      block: "rgba(255,255,255,0.024)",
      blockHover: "rgba(255,255,255,0.04)",
      accent: "#F5F5F5",
    },
  },

  // Typography
  typography: {
    fonts: {
      sans: [
        "var(--font-geist-sans)",
        "system-ui",
        "-apple-system",
        "sans-serif",
      ],
      mono: [
        "var(--font-geist-mono)",
        "Menlo",
        "Monaco",
        "Consolas",
        "monospace",
      ],
    },

    scale: {
      xs: "0.75rem",
      sm: "0.875rem",
      base: "1rem",
      lg: "1.125rem",
      xl: "1.25rem",
      "2xl": "1.5rem",
      "3xl": "1.875rem",
      "4xl": "2.25rem",
      "5xl": "3rem",
    },

    weights: {
      normal: "400",
      medium: "500",
      semibold: "600",
      bold: "700",
    },
  },

  // Spacing - 8pt grid system
  spacing: {
    px: "1px",
    0: "0",
    1: "0.25rem",
    2: "0.5rem",
    3: "0.75rem",
    4: "1rem",
    5: "1.25rem",
    6: "1.5rem",
    8: "2rem",
    10: "2.5rem",
    12: "3rem",
    16: "4rem",
    20: "5rem",
    24: "6rem",
  },

  // Border radius
  radii: {
    none: "0",
    sm: "0.125rem",
    default: "0.25rem",
    md: "0.375rem",
    lg: "0.5rem",
    xl: "0.75rem",
    "2xl": "1rem",
    full: "9999px",
  },

  // Shadows
  shadows: {
    sm: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
    default: "0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)",
    md: "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)",
    lg: "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
    xl: "0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)",
    inner: "inset 0 2px 4px 0 rgb(0 0 0 / 0.06)",
    glow: "0 0 20px rgb(255 255 255 / 0.08)",
  },

  // Animation
  animation: {
    durations: {
      fast: "150ms",
      normal: "250ms",
      slow: "350ms",
      slower: "500ms",
    },
    easings: {
      default: "cubic-bezier(0.4, 0, 0.2, 1)",
      in: "cubic-bezier(0.4, 0, 1, 1)",
      out: "cubic-bezier(0, 0, 0.2, 1)",
      inOut: "cubic-bezier(0.4, 0, 0.2, 1)",
      bounce: "cubic-bezier(0.22, 1, 0.36, 1)",
    },
  },

  // Breakpoints
  breakpoints: {
    sm: "640px",
    md: "768px",
    lg: "1024px",
    xl: "1280px",
    "2xl": "1536px",
  },
} as const;

export type Theme = typeof theme;
export type ThemeColors = typeof theme.colors;
export type ThemeTypography = typeof theme.typography;

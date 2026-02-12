// Buffalo Projects - Earthy Builder Theme
// Warm cream, forest green, burnt orange

export const theme = {
  colors: {
    // Background layers - Warm cream hierarchy
    background: {
      primary: "#FEFDF8", // Cream base
      secondary: "#F5F0E8", // Cards, elevated surfaces
      tertiary: "#EDE7DB", // Hover states
      overlay: "#1a1a1a66", // Modal backgrounds
    },

    // Forest Green System - Grounded & Natural
    buffalo: {
      50: "#f0fdf0",
      100: "#dcfcdc",
      200: "#b8f5b8",
      300: "#86e086",
      400: "#4ec24e",
      500: "#2D5016", // Primary forest green
      600: "#1e3a0f",
      700: "#152b0a",
      800: "#0f1f07",
      900: "#0a1505",
      950: "#060d03",
    },

    // Text hierarchy - Warm, readable contrast
    text: {
      primary: "#1a1a1a", // Headings, primary content
      secondary: "#52525b", // Subheadings, descriptions
      tertiary: "#71717a", // Labels, meta information
      inverse: "#FEFDF8", // Text on dark backgrounds
      accent: "#2D5016", // Links, interactive text
    },

    // Borders & Dividers - Warm gray
    border: {
      primary: "#d6d0c4", // Main borders
      secondary: "#e8e2d6", // Subtle dividers
      accent: "#2D5016", // Focus, active borders
      error: "#ef4444", // Error states
      success: "#22c55e", // Success states
    },

    // Status colors
    status: {
      success: {
        background: "#f0fdf4",
        border: "#86efac",
        text: "#166534",
      },
      warning: {
        background: "#fffbeb",
        border: "#fcd34d",
        text: "#92400e",
      },
      error: {
        background: "#fef2f2",
        border: "#fca5a5",
        text: "#991b1b",
      },
      info: {
        background: "#f0fdf0",
        border: "#86e086",
        text: "#1e3a0f",
      },
    },

    // Workspace-specific colors
    workspace: {
      canvas: "#F5F0E8", // BMC background
      block: "#FEFDF8", // Individual BMC blocks
      blockHover: "#EDE7DB", // BMC block hover
      accent: "#2D5016", // Interactive elements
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

  // Shadows - Softer for light theme
  shadows: {
    sm: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
    default: "0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)",
    md: "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)",
    lg: "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
    xl: "0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)",
    inner: "inset 0 2px 4px 0 rgb(0 0 0 / 0.06)",
    glow: "0 0 20px rgb(45 80 22 / 0.15)", // Forest green glow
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
      bounce: "cubic-bezier(0.68, -0.55, 0.265, 1.55)",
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

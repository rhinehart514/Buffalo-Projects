import type { Config } from "tailwindcss";

// Single source of truth for motion — generated from
// src/tokens/source/scale.tokens.json (`pnpm tokens:build`). Keeps the Tailwind
// class names while pulling values from the same scale as primitives/motion.ts.
import { GENERATED_SCALES } from "./src/tokens/generated/scales";

const config = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "1.5rem",
      screens: {
        "2xl": "1280px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        "border-hover": "hsl(var(--border-hover))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        "foreground-secondary": "hsl(var(--foreground-secondary))",
        surface: {
          DEFAULT: "hsl(var(--surface))",
          elevated: "hsl(var(--surface-elevated))",
          hover: "hsl(var(--surface-hover))",
        },
        glass: {
          fill: "hsl(var(--glass-fill))",
          "fill-elevated": "hsl(var(--glass-fill-elevated))",
          "fill-strong": "hsl(var(--glass-fill-strong))",
          border: "hsl(var(--glass-border))",
          "border-hover": "hsl(var(--glass-border-hover))",
          "border-strong": "hsl(var(--glass-border-strong))",
          "accent-border": "hsl(var(--glass-accent-border))",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
          hover: "hsl(var(--primary-hover))",
          subtle: "hsl(var(--primary-subtle))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
          muted: "hsl(var(--success-muted))",
          glow: "hsl(var(--success-glow))",
        },
        warning: {
          DEFAULT: "hsl(var(--warning))",
          foreground: "hsl(var(--warning-foreground))",
          muted: "hsl(var(--warning-muted))",
          glow: "hsl(var(--warning-glow))",
        },
        info: {
          DEFAULT: "hsl(var(--info))",
          foreground: "hsl(var(--info-foreground))",
          muted: "hsl(var(--info-muted))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
          muted: "hsl(var(--destructive-muted))",
        },
        divider: {
          DEFAULT: "hsl(var(--divider))",
          strong: "hsl(var(--divider-strong))",
        },
        glow: {
          neutral: "hsl(var(--glow-neutral))",
          muted: "hsl(var(--glow-muted))",
          accent: "hsl(var(--glow-accent))",
        },
        nav: {
          active: "hsl(var(--nav-active))",
          "active-text": "hsl(var(--nav-active-text))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        skeleton: "hsl(var(--skeleton))",
        pen: {
          bg: "var(--pen-bg)",
          "dark-bg": "var(--pen-dark-bg)",
          "dark-bg-elevated": "var(--pen-dark-bg-elevated)",
          "surface-primary": "var(--pen-surface-primary)",
          "surface-secondary": "var(--pen-surface-secondary)",
          "surface-elevated": "var(--pen-surface-elevated)",
          "surface-hover": "var(--pen-surface-hover)",
          "card-surface": "var(--pen-card-surface)",
          "glass-fill": "var(--pen-glass-fill)",
          "glass-border": "var(--pen-glass-border)",
          "glass-hover": "var(--pen-glass-hover)",
          "text-primary": "var(--pen-text-primary)",
          "text-secondary": "var(--pen-text-secondary)",
          "text-tertiary": "var(--pen-text-tertiary)",
          accent: "var(--pen-accent)",
          "accent-strong": "var(--pen-accent-strong)",
          "accent-glow": "var(--pen-accent-glow)",
          "accent-muted": "var(--pen-accent-muted)",
          "accent-primary": "var(--pen-accent-primary)",
          success: "var(--pen-success)",
          "success-muted": "var(--pen-success-muted)",
          warning: "var(--pen-warning)",
          "warning-muted": "var(--pen-warning-muted)",
          danger: "var(--pen-danger)",
          "danger-muted": "var(--pen-danger-muted)",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "Consolas", "monospace"],
        display: ["var(--font-display)", "system-ui", "sans-serif"],
      },
      // Canonical column widths — name the two load-bearing measures so they
      // stop being per-page arbitrary values. `reading` (~1000px) is the calm
      // record/workspace column (/app, /b/[handle], project pages); `wow` is
      // the 56rem synthesis/reveal column (/join). Use `max-w-reading` /
      // `max-w-wow` instead of `max-w-[1000px]` / `max-w-[56rem]`.
      maxWidth: {
        reading: "1000px",
        wow: "56rem",
      },
      boxShadow: {
        sm: "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
        DEFAULT: "0 2px 8px 0 rgba(0, 0, 0, 0.08)",
        md: "0 4px 12px 0 rgba(0, 0, 0, 0.1)",
        lg: "0 8px 24px 0 rgba(0, 0, 0, 0.12)",
        xl: "0 16px 48px 0 rgba(0, 0, 0, 0.15)",
        // Bubbly register (2026-06-16): soft ambient elevation for content
        // cards. Tuned low + wide for the dark default — the lift reads as
        // depth, not a 2021 drop-shadow. `card` is the resting state,
        // `lift` the hover/raised step.
        card: "0 1px 2px 0 rgba(0, 0, 0, 0.16), 0 8px 24px -8px rgba(0, 0, 0, 0.30)",
        lift: "0 2px 4px 0 rgba(0, 0, 0, 0.18), 0 16px 40px -12px rgba(0, 0, 0, 0.42)",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 4px)",
        sm: "calc(var(--radius) - 6px)",
        button: "var(--radius-button)",
        card: "var(--radius-card)",
        input: "var(--radius-input)",
        badge: "var(--radius-badge)",
        dialog: "var(--radius-dialog)",
        sheet: "var(--radius-sheet)",
        control: "var(--radius-control)",
        panel: "var(--radius-panel)",
        overlay: "var(--radius-overlay)",
        shell: "var(--radius-shell)",
      },
      backdropBlur: {
        surface: "var(--blur)",
      },
      // Semantic opacity roles — `opacity-disabled` / `opacity-secondary` / …
      // single-source the state-dimming weights so disabled/secondary stop
      // being ad-hoc `opacity-30/50/60`. Mirrors OPACITY_ROLE in
      // tokens/primitives/effects.ts.
      opacity: {
        hidden: "0",
        ghost: "0.3",
        disabled: "0.5",
        secondary: "0.7",
        visible: "1",
      },
      transitionDuration: {
        micro: GENERATED_SCALES.duration.micro,
        fast: GENERATED_SCALES.duration.fast,
        DEFAULT: GENERATED_SCALES.duration.DEFAULT,
        medium: GENERATED_SCALES.duration.medium,
        slow: GENERATED_SCALES.duration.slow,
      },
      transitionTimingFunction: {
        "apple-out": GENERATED_SCALES.easing.appleOut,
        "apple-in": GENERATED_SCALES.easing.appleIn,
        "apple-in-out": GENERATED_SCALES.easing.appleInOut,
        spring: GENERATED_SCALES.easing.spring,
      },
      keyframes: {
        "accordion-down": {
          from: {
            height: "0",
          },
          to: {
            height: "var(--radix-accordion-content-height)",
          },
        },
        "accordion-up": {
          from: {
            height: "var(--radix-accordion-content-height)",
          },
          to: {
            height: "0",
          },
        },
        "fade-in": {
          from: {
            opacity: "0",
          },
          to: {
            opacity: "1",
          },
        },
        "slide-up": {
          from: {
            opacity: "0",
            transform: "translateY(20px)",
          },
          to: {
            opacity: "1",
            transform: "translateY(0)",
          },
        },
        "scale-in": {
          from: {
            opacity: "0",
            transform: "scale(0.95)",
          },
          to: {
            opacity: "1",
            transform: "scale(1)",
          },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.35s cubic-bezier(0, 0, 0.58, 1)",
        "accordion-up": "accordion-up 0.3s cubic-bezier(0.42, 0, 1, 1)",
        "fade-in": "fade-in 0.35s cubic-bezier(0, 0, 0.58, 1)",
        "slide-up": "slide-up 0.35s cubic-bezier(0, 0, 0.58, 1)",
        "scale-in": "scale-in 0.35s cubic-bezier(0, 0, 0.58, 1)",
      },
    },
  },
  plugins: [],
} satisfies Config;

export default config;

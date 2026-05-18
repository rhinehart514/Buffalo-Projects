/**
 * Buffalo Projects - Component-Specific Semantic Tokens
 *
 * Maps primitives to specific component patterns (buttons, cards, inputs, etc.)
 * USE THESE for consistent component styling.
 *
 * Product identity: restrained Buffalo blue, evidence-led surfaces, and
 * workflow primitives for trust, readiness, and sendability.
 */

import { COLOR_PRIMITIVES } from "../primitives/colors";
import { BORDER_RADIUS, BOX_SHADOW } from "../primitives/effects";
import { SPACING_PRIMITIVES } from "../primitives/spacing";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUTTON TOKENS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const BUTTON = {
  // Primary button for the main command on a surface.
  primary: {
    background: {
      default: COLOR_PRIMITIVES.neutral[900],
      hover: COLOR_PRIMITIVES.neutral[800],
      active: COLOR_PRIMITIVES.neutral[700],
      disabled: COLOR_PRIMITIVES.neutral[200],
    },
    text: {
      default: COLOR_PRIMITIVES.neutral[50], // dark text on light bg
      disabled: COLOR_PRIMITIVES.neutral[500],
    },
    border: "transparent",
    shadow: `0 2px 12px rgba(59, 130, 246, 0.08)`,
    radius: BORDER_RADIUS.lg,
  },

  // Secondary button.
  secondary: {
    background: {
      default: COLOR_PRIMITIVES.glass.fill,
      hover: COLOR_PRIMITIVES.glass.fillElevated,
      active: COLOR_PRIMITIVES.glass.fillStrong,
      disabled: COLOR_PRIMITIVES.neutral[100],
    },
    text: {
      default: COLOR_PRIMITIVES.neutral[900],
      disabled: COLOR_PRIMITIVES.neutral[500],
    },
    border: COLOR_PRIMITIVES.glass.borderStrong,
    shadow: BOX_SHADOW.none,
    radius: BORDER_RADIUS.lg,
  },

  // Ghost button (subtle actions)
  ghost: {
    background: {
      default: "transparent",
      hover: "rgba(255, 255, 255, 0.05)",
      active: "rgba(255, 255, 255, 0.08)",
      disabled: "transparent",
    },
    text: {
      default: COLOR_PRIMITIVES.neutral[600],
      hover: COLOR_PRIMITIVES.neutral[1000],
      disabled: COLOR_PRIMITIVES.neutral[400],
    },
    border: "transparent",
    shadow: BOX_SHADOW.none,
    radius: BORDER_RADIUS.md,
  },

  // Outline button
  outline: {
    background: {
      default: "transparent",
      hover: "rgba(255, 255, 255, 0.03)",
      active: "rgba(255, 255, 255, 0.05)",
      disabled: "transparent",
    },
    text: {
      default: COLOR_PRIMITIVES.neutral[1000],
      disabled: COLOR_PRIMITIVES.neutral[500],
    },
    border: {
      default: COLOR_PRIMITIVES.neutral[200],
      hover: COLOR_PRIMITIVES.neutral[300],
      disabled: COLOR_PRIMITIVES.neutral[200],
    },
    shadow: BOX_SHADOW.none,
    radius: BORDER_RADIUS.md,
  },

  // Destructive button (delete, remove)
  destructive: {
    background: {
      default: COLOR_PRIMITIVES.red[600],
      hover: COLOR_PRIMITIVES.red[700],
      active: COLOR_PRIMITIVES.red[800],
      disabled: COLOR_PRIMITIVES.neutral[200],
    },
    text: {
      default: COLOR_PRIMITIVES.neutral[1000],
      disabled: COLOR_PRIMITIVES.neutral[500],
    },
    border: "transparent",
    shadow: BOX_SHADOW.sm,
    radius: BORDER_RADIUS.md,
  },

  // Size variants
  size: {
    xs: {
      padding: `${SPACING_PRIMITIVES.rem[1.5]} ${SPACING_PRIMITIVES.rem[3]}`,
      fontSize: "0.75rem",
      height: "1.75rem",
    },
    sm: {
      padding: `${SPACING_PRIMITIVES.rem[2]} ${SPACING_PRIMITIVES.rem[3]}`,
      fontSize: "0.875rem",
      height: "2rem",
    },
    md: {
      padding: `${SPACING_PRIMITIVES.rem[2.5]} ${SPACING_PRIMITIVES.rem[4]}`,
      fontSize: "0.875rem",
      height: "2.5rem",
    },
    lg: {
      padding: `${SPACING_PRIMITIVES.rem[3]} ${SPACING_PRIMITIVES.rem[6]}`,
      fontSize: "1rem",
      height: "3rem",
    },
    xl: {
      padding: `${SPACING_PRIMITIVES.rem[4]} ${SPACING_PRIMITIVES.rem[8]}`,
      fontSize: "1rem",
      height: "3.5rem",
    },
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CARD TOKENS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const CARD = {
  // Default card
  default: {
    background: COLOR_PRIMITIVES.neutral[100],
    border: "rgba(255, 255, 255, 0.08)",
    shadow: BOX_SHADOW.none,
    radius: BORDER_RADIUS.xl,
    padding: SPACING_PRIMITIVES.rem[6],
  },

  // Elevated card (more prominent)
  elevated: {
    background: COLOR_PRIMITIVES.neutral[100],
    border: "rgba(255, 255, 255, 0.1)",
    shadow: BOX_SHADOW.md,
    radius: BORDER_RADIUS.xl,
    padding: SPACING_PRIMITIVES.rem[6],
  },

  // Interactive card (clickable)
  interactive: {
    background: {
      default: "rgba(255, 255, 255, 0.03)",
      hover: "rgba(255, 255, 255, 0.05)",
      active: "rgba(255, 255, 255, 0.08)",
    },
    border: {
      default: "rgba(255, 255, 255, 0.08)",
      hover: "rgba(255, 255, 255, 0.12)",
    },
    shadow: BOX_SHADOW.none,
    radius: BORDER_RADIUS.xl,
    padding: SPACING_PRIMITIVES.rem[6],
  },

  // Translucent card. Use only when a soft material layer helps inspection.
  glass: {
    background: COLOR_PRIMITIVES.glass.fill,
    border: COLOR_PRIMITIVES.glass.border,
    shadow: `0 8px 40px rgba(0, 0, 0, 0.1)`,
    innerHighlight: "inset 0 1px 0 rgba(255, 255, 255, 0.03)",
    radius: BORDER_RADIUS["2xl"],
    padding: SPACING_PRIMITIVES.rem[6],
    backdropBlur: COLOR_PRIMITIVES.glass.backdrop,
  },

  // Accent glass card — blue-tinted for featured content
  glassAccent: {
    background: COLOR_PRIMITIVES.glass.fillElevated,
    border: COLOR_PRIMITIVES.glass.accentBorder,
    shadow: `0 8px 40px rgba(59, 130, 246, 0.05)`,
    innerHighlight: "inset 0 1px 0 rgba(59, 130, 246, 0.06)",
    radius: BORDER_RADIUS["2xl"],
    padding: SPACING_PRIMITIVES.rem[6],
    backdropBlur: COLOR_PRIMITIVES.glass.backdrop,
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// INPUT TOKENS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const INPUT = {
  default: {
    background: {
      default: COLOR_PRIMITIVES.neutral[100],
      hover: COLOR_PRIMITIVES.neutral[150],
      focus: COLOR_PRIMITIVES.neutral[100],
      disabled: COLOR_PRIMITIVES.neutral[50],
    },
    border: {
      default: COLOR_PRIMITIVES.glass.borderStrong,
      hover: "rgba(255, 255, 255, 0.12)",
      focus: COLOR_PRIMITIVES.blue[500], // Blue focus ring
      error: COLOR_PRIMITIVES.red[600],
      disabled: COLOR_PRIMITIVES.neutral[200],
    },
    text: {
      default: COLOR_PRIMITIVES.neutral[900],
      placeholder: COLOR_PRIMITIVES.neutral[500],
      disabled: COLOR_PRIMITIVES.neutral[400],
    },
    shadow: {
      default: BOX_SHADOW.none,
      focus: `0 0 0 3px rgba(59, 130, 246, 0.15)`,
      error: `0 0 0 3px rgba(239, 68, 68, 0.1)`,
    },
    radius: BORDER_RADIUS.lg,
    padding: `${SPACING_PRIMITIVES.rem[2.5]} ${SPACING_PRIMITIVES.rem[3]}`,
    height: "2.5rem",
  },

  // Size variants
  size: {
    sm: {
      padding: `${SPACING_PRIMITIVES.rem[2]} ${SPACING_PRIMITIVES.rem[3]}`,
      fontSize: "0.875rem",
      height: "2rem",
    },
    md: {
      padding: `${SPACING_PRIMITIVES.rem[2.5]} ${SPACING_PRIMITIVES.rem[3]}`,
      fontSize: "0.875rem",
      height: "2.5rem",
    },
    lg: {
      padding: `${SPACING_PRIMITIVES.rem[3]} ${SPACING_PRIMITIVES.rem[4]}`,
      fontSize: "1rem",
      height: "3rem",
    },
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BADGE TOKENS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const BADGE = {
  default: {
    background: COLOR_PRIMITIVES.neutral[150],
    text: COLOR_PRIMITIVES.neutral[600],
    border: "transparent",
    radius: BORDER_RADIUS.md,
  },
  primary: {
    background: "rgba(59, 130, 246, 0.1)", // Indigo tint
    text: COLOR_PRIMITIVES.blue[500],
    border: "transparent",
    radius: BORDER_RADIUS.md,
  },
  success: {
    background: COLOR_PRIMITIVES.semantic.successMuted, // #5CB85C1A
    text: COLOR_PRIMITIVES.green[500], // #5CB85C
    border: "transparent",
    radius: BORDER_RADIUS.md,
  },
  warning: {
    background: COLOR_PRIMITIVES.semantic.warningMuted, // #F59E0B1A
    text: COLOR_PRIMITIVES.amber[500], // #F59E0B
    border: "transparent",
    radius: BORDER_RADIUS.md,
  },
  error: {
    background: COLOR_PRIMITIVES.semantic.dangerMuted, // #E85D5D1A
    text: COLOR_PRIMITIVES.red[500], // #E85D5D
    border: "transparent",
    radius: BORDER_RADIUS.md,
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// DIALOG/MODAL TOKENS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const DIALOG = {
  overlay: "rgba(0, 0, 0, 0.6)",
  content: {
    background: COLOR_PRIMITIVES.neutral[50],
    border: "rgba(255, 255, 255, 0.1)",
    shadow: BOX_SHADOW["2xl"],
    radius: BORDER_RADIUS.xl,
    padding: SPACING_PRIMITIVES.rem[6],
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TOOLTIP TOKENS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const TOOLTIP = {
  background: COLOR_PRIMITIVES.neutral[900],
  text: COLOR_PRIMITIVES.neutral[0],
  border: "transparent",
  shadow: BOX_SHADOW.lg,
  radius: BORDER_RADIUS.md,
  padding: `${SPACING_PRIMITIVES.rem[2]} ${SPACING_PRIMITIVES.rem[3]}`,
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// WORKSPACE-SPECIFIC TOKENS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Workspace Canvas Block Tokens
 * Used for Business Model Canvas 9-block grid
 */
export const CANVAS_BLOCK = {
  // Standard block - auto-height, compact spacing
  standard: {
    background: {
      default: "rgba(255, 255, 255, 0.02)",
      hover: "rgba(255, 255, 255, 0.05)",
      active: "rgba(255, 255, 255, 0.08)",
    },
    border: {
      default: "rgba(255, 255, 255, 0.1)",
      hover: "rgba(59, 130, 246, 0.4)", // Indigo hover
      complete: "rgba(59, 130, 246, 0.3)", // Indigo when complete
    },
    radius: BORDER_RADIUS.lg,
    padding: SPACING_PRIMITIVES.rem[2],
    minHeight: "auto",
  },

  // Core block (Value Propositions)
  core: {
    background: {
      default: "rgba(59, 130, 246, 0.12)", // Indigo
      hover: "rgba(59, 130, 246, 0.15)",
    },
    border: {
      default: "rgba(59, 130, 246, 0.4)",
    },
    radius: BORDER_RADIUS["2xl"],
    padding: SPACING_PRIMITIVES.rem[3],
  },
} as const;

/**
 * Workspace Pivot Timeline Tokens
 * Magnitude-based colors for pivot visualization
 */
export const PIVOT = {
  minor: {
    background: "rgba(59, 130, 246, 0.15)", // Indigo
    border: "rgba(59, 130, 246, 0.4)",
    node: "rgba(59, 130, 246, 0.2)",
    text: COLOR_PRIMITIVES.blue[400],
  },
  major: {
    background: "rgba(59, 130, 246, 0.2)", // Blue-500
    border: "rgba(59, 130, 246, 0.4)",
    node: "rgba(59, 130, 246, 0.25)",
    text: COLOR_PRIMITIVES.blue[400],
  },
  complete: {
    background: "rgba(124, 58, 237, 0.2)", // Purple-600
    border: "rgba(124, 58, 237, 0.4)",
    node: "rgba(124, 58, 237, 0.25)",
    text: COLOR_PRIMITIVES.purple[400],
  },
} as const;

/**
 * Workspace Surface Tokens
 * Common workspace-specific backgrounds and borders
 */
export const WORKSPACE_SURFACE = {
  // Subtle surfaces (dropzones, background cards)
  subtle: {
    background: "rgba(255, 255, 255, 0.02)",
    border: "rgba(255, 255, 255, 0.1)",
  },

  // Muted surfaces (panels, sidebars)
  muted: {
    background: "rgba(255, 255, 255, 0.05)",
    border: "rgba(255, 255, 255, 0.1)",
  },

  // Elevated surfaces (floating cards, modals)
  elevated: {
    background: "rgba(255, 255, 255, 0.08)",
    border: "rgba(255, 255, 255, 0.1)",
  },

  // Primary accent surface (highlights, active states)
  primaryAccent: {
    background: "rgba(59, 130, 246, 0.1)", // Indigo
    border: "rgba(59, 130, 246, 0.3)",
  },
} as const;

/**
 * Workspace Stage Colors
 * For project stage badges and indicators
 * Uses Buffalo blue as the primary color with variants for different stages
 */
export const STAGE_COLORS = {
  idea: {
    background: "rgba(59, 130, 246, 0.15)", // Indigo for ideas
    text: COLOR_PRIMITIVES.blue[400],
    border: "rgba(59, 130, 246, 0.3)",
    className: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  },
  research: {
    background: "rgba(124, 58, 237, 0.15)", // Purple for research
    text: COLOR_PRIMITIVES.purple[400],
    border: "rgba(124, 58, 237, 0.3)",
    className: "bg-purple-500/15 text-purple-400 border-purple-500/30",
  },
  planning: {
    background: "rgba(59, 130, 246, 0.15)", // Lighter blue for planning
    text: COLOR_PRIMITIVES.blue[400],
    border: "rgba(59, 130, 246, 0.3)",
    className: "bg-blue-400/15 text-blue-300 border-blue-400/30",
  },
  building: {
    background: "rgba(20, 184, 166, 0.15)", // Teal for building
    text: COLOR_PRIMITIVES.teal[400],
    border: "rgba(20, 184, 166, 0.3)",
    className: "bg-teal-500/15 text-teal-400 border-teal-500/30",
  },
  testing: {
    background: "rgba(245, 158, 11, 0.15)", // Amber for testing
    text: COLOR_PRIMITIVES.amber[400],
    border: "rgba(245, 158, 11, 0.3)",
    className: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  },
  launching: {
    background: "rgba(34, 197, 94, 0.15)", // Green for launching
    text: COLOR_PRIMITIVES.green[400],
    border: "rgba(34, 197, 94, 0.3)",
    className: "bg-green-500/15 text-green-400 border-green-500/30",
  },
  scaling: {
    background: "rgba(16, 185, 129, 0.15)", // Emerald for scaling
    text: COLOR_PRIMITIVES.green[500],
    border: "rgba(16, 185, 129, 0.3)",
    className: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  },
} as const;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPE EXPORTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "outline"
  | "destructive";
export type ButtonSize = keyof typeof BUTTON.size;
export type CardVariant = keyof typeof CARD;
export type InputSize = keyof typeof INPUT.size;
export type BadgeVariant = keyof typeof BADGE;
export type PivotMagnitude = keyof typeof PIVOT;
export type ProjectStage = keyof typeof STAGE_COLORS;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// WEDGE COMPONENT TOKENS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Wedge UI Tokens
 * Used for validation, reflection, peer intelligence, and narrative components.
 * These differentiate Buffalo Projects from generic canvas tools.
 */
export const WEDGE = {
  /** Reflection prompts - uses blue */
  reflection: {
    background: "rgba(59, 130, 246, 0.08)",
    border: "rgba(59, 130, 246, 0.2)",
    borderHigh: "rgba(59, 130, 246, 0.4)",
    accent: COLOR_PRIMITIVES.blue[500],
    iconBg: "rgba(59, 130, 246, 0.2)",
  },

  /** Evidence gap indicators - amber warning colors */
  evidence: {
    empty: {
      background: "rgba(255, 255, 255, 0.02)",
      border: "rgba(255, 255, 255, 0.08)",
      text: COLOR_PRIMITIVES.neutral[500],
    },
    claimed: {
      background: "rgba(245, 158, 11, 0.1)",
      border: "rgba(245, 158, 11, 0.3)",
      text: COLOR_PRIMITIVES.amber[400],
    },
    partial: {
      background: "rgba(59, 130, 246, 0.1)",
      border: "rgba(59, 130, 246, 0.3)",
      text: COLOR_PRIMITIVES.blue[400],
    },
    supported: {
      background: COLOR_PRIMITIVES.semantic.successMuted, // #5CB85C1A
      border: "rgba(92, 184, 92, 0.3)", // #5CB85C4D
      text: COLOR_PRIMITIVES.green[500], // #5CB85C
    },
  },

  /** Peer intelligence - purple for community */
  peer: {
    background: "rgba(124, 58, 237, 0.08)",
    border: "rgba(124, 58, 237, 0.2)",
    accent: COLOR_PRIMITIVES.purple[400],
    iconBg: "rgba(124, 58, 237, 0.2)",
  },

  /** Narrative export - teal for storytelling */
  narrative: {
    background: "rgba(20, 184, 166, 0.08)",
    border: "rgba(20, 184, 166, 0.2)",
    accent: COLOR_PRIMITIVES.teal[400],
    iconBg: "rgba(20, 184, 166, 0.2)",
  },
} as const;

export type WedgeTheme = keyof typeof WEDGE;
export type EvidenceStatus = keyof typeof WEDGE.evidence;

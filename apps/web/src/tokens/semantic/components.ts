/**
 * Buffalo Projects - Component-Specific Semantic Tokens
 *
 * Maps primitives to specific component patterns (buttons, cards, inputs, etc.)
 * USE THESE for consistent component styling.
 *
 * Product identity: restrained neutral product, evidence-led surfaces, and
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
    shadow: `0 2px 12px rgba(0, 0, 0, 0.08)`,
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

  // Accent glass card — neutral emphasis for featured content
  glassAccent: {
    background: COLOR_PRIMITIVES.glass.fillElevated,
    border: COLOR_PRIMITIVES.glass.accentBorder,
    shadow: `0 8px 40px rgba(255, 255, 255, 0.05)`,
    innerHighlight: "inset 0 1px 0 rgba(255, 255, 255, 0.06)",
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
      focus: COLOR_PRIMITIVES.neutral[900],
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
      focus: `0 0 0 3px rgba(255, 255, 255, 0.1)`,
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
    background: "rgba(255, 255, 255, 0.08)", // Neutral tint
    text: COLOR_PRIMITIVES.neutral[700],
    border: "transparent",
    radius: BORDER_RADIUS.md,
  },
  success: {
    background: COLOR_PRIMITIVES.semantic.successMuted, // #2F73F01A — brand blue
    text: COLOR_PRIMITIVES.blue[500], // #2F73F0 — brand blue
    border: "transparent",
    radius: BORDER_RADIUS.md,
  },
  warning: {
    background: COLOR_PRIMITIVES.semantic.warningMuted, // #D991261A
    text: COLOR_PRIMITIVES.amber[500], // #D99126
    border: "transparent",
    radius: BORDER_RADIUS.md,
  },
  error: {
    background: COLOR_PRIMITIVES.semantic.dangerMuted, // #C760601A
    text: COLOR_PRIMITIVES.red[500], // #C76060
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
      hover: "rgba(255, 255, 255, 0.18)", // Neutral hover
      complete: "rgba(255, 255, 255, 0.16)", // Neutral when complete
    },
    radius: BORDER_RADIUS.lg,
    padding: SPACING_PRIMITIVES.rem[2],
    minHeight: "auto",
  },

  // Core block (Value Propositions)
  core: {
    background: {
      default: "rgba(255, 255, 255, 0.08)", // Neutral
      hover: "rgba(255, 255, 255, 0.1)",
    },
    border: {
      default: "rgba(255, 255, 255, 0.18)",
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
    background: "rgba(255, 255, 255, 0.1)", // Neutral
    border: "rgba(255, 255, 255, 0.18)",
    node: "rgba(255, 255, 255, 0.12)",
    text: COLOR_PRIMITIVES.neutral[700],
  },
  major: {
    background: "rgba(255, 255, 255, 0.12)", // Neutral
    border: "rgba(255, 255, 255, 0.18)",
    node: "rgba(255, 255, 255, 0.14)",
    text: COLOR_PRIMITIVES.neutral[700],
  },
  complete: {
    background: "rgba(255, 255, 255, 0.12)", // Neutral
    border: "rgba(255, 255, 255, 0.18)",
    node: "rgba(255, 255, 255, 0.14)",
    text: COLOR_PRIMITIVES.neutral[700],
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
    background: "rgba(255, 255, 255, 0.08)",
    border: "rgba(255, 255, 255, 0.18)",
  },
} as const;

/**
 * Workspace Stage Colors
 * For project stage badges and indicators
 * Uses neutral emphasis with semantic status colors only where status matters.
 */
export const STAGE_COLORS = {
  idea: {
    background: "rgba(255, 255, 255, 0.08)",
    text: COLOR_PRIMITIVES.neutral[700],
    border: "rgba(255, 255, 255, 0.16)",
    className: "bg-muted text-muted-foreground border-border",
  },
  research: {
    background: "rgba(255, 255, 255, 0.08)",
    text: COLOR_PRIMITIVES.neutral[700],
    border: "rgba(255, 255, 255, 0.16)",
    className: "bg-muted text-muted-foreground border-border",
  },
  planning: {
    background: "rgba(255, 255, 255, 0.08)",
    text: COLOR_PRIMITIVES.neutral[700],
    border: "rgba(255, 255, 255, 0.16)",
    className: "bg-muted text-muted-foreground border-border",
  },
  building: {
    background: "rgba(255, 255, 255, 0.08)",
    text: COLOR_PRIMITIVES.neutral[700],
    border: "rgba(255, 255, 255, 0.16)",
    className: "bg-muted text-muted-foreground border-border",
  },
  testing: {
    background: "rgba(255, 255, 255, 0.08)",
    text: COLOR_PRIMITIVES.neutral[700],
    border: "rgba(255, 255, 255, 0.16)",
    className: "bg-muted text-muted-foreground border-border",
  },
  launching: {
    background: "rgba(255, 255, 255, 0.08)",
    text: COLOR_PRIMITIVES.neutral[700],
    border: "rgba(255, 255, 255, 0.16)",
    className: "bg-muted text-muted-foreground border-border",
  },
  scaling: {
    background: "rgba(255, 255, 255, 0.08)",
    text: COLOR_PRIMITIVES.neutral[700],
    border: "rgba(255, 255, 255, 0.16)",
    className: "bg-muted text-muted-foreground border-border",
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
  /** Reflection prompts */
  reflection: {
    background: "rgba(255, 255, 255, 0.06)",
    border: "rgba(255, 255, 255, 0.16)",
    borderHigh: "rgba(255, 255, 255, 0.28)",
    accent: COLOR_PRIMITIVES.neutral[900],
    iconBg: "rgba(255, 255, 255, 0.12)",
  },

  /** Evidence gap indicators - amber warning colors */
  evidence: {
    empty: {
      background: "rgba(255, 255, 255, 0.02)",
      border: "rgba(255, 255, 255, 0.08)",
      text: COLOR_PRIMITIVES.neutral[500],
    },
    claimed: {
      background: "rgba(217, 145, 38, 0.1)",
      border: "rgba(217, 145, 38, 0.3)",
      text: COLOR_PRIMITIVES.amber[400],
    },
    partial: {
      background: "rgba(255, 255, 255, 0.06)",
      border: "rgba(255, 255, 255, 0.16)",
      text: COLOR_PRIMITIVES.neutral[700],
    },
    supported: {
      background: COLOR_PRIMITIVES.semantic.successMuted, // #2F73F01A — brand blue
      border: "rgba(47, 115, 240, 0.3)", // #2F73F04D — brand blue
      text: COLOR_PRIMITIVES.blue[500], // #2F73F0 — brand blue
    },
  },

  /** Peer intelligence */
  peer: {
    background: "rgba(255, 255, 255, 0.06)",
    border: "rgba(255, 255, 255, 0.16)",
    accent: COLOR_PRIMITIVES.neutral[700],
    iconBg: "rgba(255, 255, 255, 0.12)",
  },

  /** Narrative export */
  narrative: {
    background: "rgba(255, 255, 255, 0.06)",
    border: "rgba(255, 255, 255, 0.16)",
    accent: COLOR_PRIMITIVES.neutral[700],
    iconBg: "rgba(255, 255, 255, 0.12)",
  },
} as const;

export type WedgeTheme = keyof typeof WEDGE;
export type EvidenceStatus = keyof typeof WEDGE.evidence;

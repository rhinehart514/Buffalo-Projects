/**
 * Buffalo Projects Design System
 * Combining Apple HIG standards with Buffalo identity
 * Zero technical debt, production-ready
 */

// ====================
// Color System
// ====================

export const colors = {
  // Primary - Buffalo Bills inspired
  buffalo: {
    blue: '#003DA5',     // Primary brand color
    red: '#C8102E',      // Secondary brand color
    white: '#FFFFFF',    // Clean canvas
  },

  // Extended Palette - Buffalo environment
  environment: {
    snow: '#FAFBFC',     // Buffalo winters - backgrounds
    steel: '#64748B',    // Industrial heritage - secondary text
    lake: '#0EA5E9',     // Lake Erie - links/info
    grass: '#10B981',    // Parks - success states
    sunrise: '#F59E0B',  // New beginnings - warnings
    dusk: '#8B5CF6',     // Evening - special features
  },

  // Semantic Colors
  semantic: {
    success: '#10B981',
    error: '#EF4444',
    warning: '#F59E0B',
    info: '#0EA5E9',
    neutral: '#64748B',
  },

  // Grayscale - Apple-inspired
  gray: {
    50: '#F9FAFB',
    100: '#F3F4F6',
    200: '#E5E7EB',
    300: '#D1D5DB',
    400: '#9CA3AF',
    500: '#6B7280',
    600: '#4B5563',
    700: '#374151',
    800: '#1F2937',
    900: '#111827',
    950: '#030712',
  },

  // Dark mode foundations
  dark: {
    background: '#0A0A0B',
    surface: '#1A1A1C',
    elevated: '#2A2A2D',
    overlay: 'rgba(0, 0, 0, 0.8)',
  },
} as const;

// ====================
// Typography System
// ====================

export const typography = {
  // Font families
  fonts: {
    sans: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", system-ui, sans-serif',
    mono: '"SF Mono", "Monaco", "Inconsolata", "Fira Code", monospace',
  },

  // Type scale - Mobile first with desktop overrides
  scale: {
    // Display - Hero sections
    display: {
      size: { mobile: '2.5rem', desktop: '4rem' },      // 40px → 64px
      weight: 800,
      lineHeight: 1.1,
      letterSpacing: '-0.02em',
    },
    // Title - Page headers
    title: {
      size: { mobile: '2rem', desktop: '3rem' },         // 32px → 48px
      weight: 700,
      lineHeight: 1.2,
      letterSpacing: '-0.01em',
    },
    // Heading - Section headers
    heading: {
      size: { mobile: '1.5rem', desktop: '2rem' },       // 24px → 32px
      weight: 600,
      lineHeight: 1.3,
      letterSpacing: '-0.005em',
    },
    // Subheading - Subsections
    subheading: {
      size: { mobile: '1.25rem', desktop: '1.5rem' },    // 20px → 24px
      weight: 600,
      lineHeight: 1.4,
      letterSpacing: '0',
    },
    // Body - Main content
    body: {
      size: { mobile: '1rem', desktop: '1.125rem' },     // 16px → 18px
      weight: 400,
      lineHeight: 1.6,
      letterSpacing: '0',
    },
    // Caption - Supporting text
    caption: {
      size: { mobile: '0.875rem', desktop: '0.875rem' }, // 14px
      weight: 500,
      lineHeight: 1.5,
      letterSpacing: '0.01em',
    },
    // Micro - Smallest text
    micro: {
      size: { mobile: '0.75rem', desktop: '0.75rem' },   // 12px
      weight: 500,
      lineHeight: 1.4,
      letterSpacing: '0.02em',
    },
  },
} as const;

// ====================
// Spacing System
// ====================

export const spacing = {
  // Base unit: 4px (following Apple's 4pt grid)
  unit: 4,

  // Scale
  px: '1px',
  0: '0',
  1: '0.25rem',  // 4px
  2: '0.5rem',   // 8px
  3: '0.75rem',  // 12px
  4: '1rem',     // 16px
  5: '1.25rem',  // 20px
  6: '1.5rem',   // 24px
  8: '2rem',     // 32px
  10: '2.5rem',  // 40px
  12: '3rem',    // 48px - Minimum touch target
  16: '4rem',    // 64px
  20: '5rem',    // 80px
  24: '6rem',    // 96px
  32: '8rem',    // 128px
} as const;

// ====================
// Layout System
// ====================

export const layout = {
  // Breakpoints - Mobile first
  breakpoints: {
    sm: '640px',   // Small tablets
    md: '768px',   // Tablets
    lg: '1024px',  // Small laptops
    xl: '1280px',  // Desktops
    '2xl': '1536px', // Large screens
  },

  // Container widths
  containers: {
    xs: '320px',
    sm: '640px',
    md: '768px',
    lg: '1024px',
    xl: '1280px',
    '2xl': '1536px',
  },

  // Grid system
  grid: {
    columns: 12,
    gap: {
      mobile: '1rem',    // 16px
      tablet: '1.5rem',  // 24px
      desktop: '2rem',   // 32px
    },
  },
} as const;

// ====================
// Component Tokens
// ====================

export const components = {
  // Border radius
  radius: {
    none: '0',
    sm: '0.25rem',   // 4px
    md: '0.5rem',    // 8px
    lg: '0.75rem',   // 12px
    xl: '1rem',      // 16px
    '2xl': '1.5rem', // 24px
    full: '9999px',
  },

  // Shadows - Apple-inspired elevation
  shadows: {
    none: 'none',
    sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
    md: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
    lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
    xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
    '2xl': '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
    inner: 'inset 0 2px 4px 0 rgba(0, 0, 0, 0.06)',
  },

  // Blur effects
  blur: {
    none: '0',
    sm: '4px',
    md: '8px',
    lg: '16px',
    xl: '24px',
  },
} as const;

// ====================
// Animation Standards
// ====================

export const animation = {
  // Duration - Following Apple's guidelines
  duration: {
    instant: '0ms',
    fast: '150ms',
    normal: '250ms',
    slow: '350ms',
    slower: '500ms',
  },

  // Easing - Apple's preferred curves
  easing: {
    linear: 'linear',
    ease: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
    easeIn: 'cubic-bezier(0.42, 0, 1, 1)',
    easeOut: 'cubic-bezier(0, 0, 0.58, 1)',
    easeInOut: 'cubic-bezier(0.42, 0, 0.58, 1)',
    spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  },
} as const;

// ====================
// Interaction Standards
// ====================

export const interaction = {
  // Touch targets - Apple HIG minimum
  touchTarget: {
    minimum: '44px',  // Apple's minimum
    preferred: '48px', // Our standard
    large: '56px',    // Prominent actions
  },

  // Focus states
  focus: {
    offset: '2px',
    width: '2px',
    color: colors.buffalo.blue,
  },

  // Hover states
  hover: {
    opacity: 0.8,
    scale: 1.02,
  },

  // Active states
  active: {
    opacity: 0.9,
    scale: 0.98,
  },
} as const;

// ====================
// Z-index System
// ====================

export const zIndex = {
  base: 0,
  dropdown: 10,
  sticky: 20,
  fixed: 30,
  modalBackdrop: 40,
  modal: 50,
  popover: 60,
  tooltip: 70,
  notification: 80,
  maximum: 90,
} as const;

// ====================
// Accessibility Standards
// ====================

export const a11y = {
  // WCAG AAA color contrast ratios
  contrast: {
    minimum: 4.5,  // WCAG AA
    enhanced: 7,   // WCAG AAA
    large: 3,      // Large text AA
  },

  // Screen reader classes
  visuallyHidden: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    padding: '0',
    margin: '-1px',
    overflow: 'hidden',
    clip: 'rect(0, 0, 0, 0)',
    whiteSpace: 'nowrap',
    borderWidth: '0',
  },

  // Focus trap regions
  focusTrap: {
    modal: true,
    dropdown: true,
    popover: true,
  },
} as const;

// ====================
// Performance Budgets
// ====================

export const performance = {
  // Core Web Vitals targets
  metrics: {
    LCP: 2500,     // Largest Contentful Paint (ms)
    FID: 100,      // First Input Delay (ms)
    CLS: 0.1,      // Cumulative Layout Shift
    FCP: 1800,     // First Contentful Paint (ms)
    TTFB: 800,     // Time to First Byte (ms)
    INP: 200,      // Interaction to Next Paint (ms)
  },

  // Bundle size budgets
  bundles: {
    initial: 150,   // KB (gzipped)
    lazy: 50,       // KB per lazy chunk
    total: 500,     // KB total application
  },

  // Image optimization
  images: {
    maxWidth: 1920,
    quality: 85,
    formats: ['webp', 'avif'],
  },
} as const;

// ====================
// Type Exports
// ====================

export type ColorToken = typeof colors;
export type TypographyToken = typeof typography;
export type SpacingToken = typeof spacing;
export type LayoutToken = typeof layout;
export type ComponentToken = typeof components;
export type AnimationToken = typeof animation;
export type InteractionToken = typeof interaction;

// Export complete design system
export const designSystem = {
  colors,
  typography,
  spacing,
  layout,
  components,
  animation,
  interaction,
  zIndex,
  a11y,
  performance,
} as const;

export default designSystem;
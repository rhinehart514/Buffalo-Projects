# YC/SF Design System Guide
**Buffalo Projects - San Francisco Startup Aesthetic**

> *"Make it simple, make it fast, make it obvious."*
> The design philosophy of Y Combinator and San Francisco's best startups.

---

## Table of Contents

1. [Philosophy](#philosophy)
2. [Visual Principles](#visual-principles)
3. [Color System](#color-system)
4. [Typography](#typography)
5. [Layout Patterns](#layout-patterns)
6. [Component Library](#component-library)
7. [Animation Principles](#animation-principles)
8. [Interaction Patterns](#interaction-patterns)
9. [Real-World Examples](#real-world-examples)

---

## Philosophy

### The YC/SF Aesthetic

The YC/SF design language is characterized by:

1. **Radical Simplicity** - Remove everything that doesn't serve the user
2. **Information Density** - Pack more value into less space
3. **Speed Bias** - Every interaction should feel instant
4. **Confidence** - No hedging, no apologies, direct communication
5. **Functional Beauty** - Design serves purpose, not decoration

### Core Principles

```typescript
const YC_DESIGN_PRINCIPLES = {
  hierarchy: "Content first, chrome second",
  speed: "Instant feedback on every interaction",
  clarity: "No user should wonder what to do next",
  restraint: "Every pixel must earn its place",
  accessibility: "Fast for experts, clear for beginners"
} as const;
```

---

## Visual Principles

### 1. Monochrome Foundation

**The Palette:**
- **Black Canvas** - `#000000` (true black, not dark gray)
- **White Text** - `#FFFFFF` (high contrast, no compromises)
- **Gray Layers** - 3-4 carefully chosen grays for hierarchy
- **One Accent** - Usually blue, used sparingly

```css
/* ✅ YC/SF Approach */
.card {
  background: #000000;
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #FFFFFF;
}

/* ❌ Avoid */
.card {
  background: linear-gradient(135deg, #1a1a1a, #2d2d2d);
  border: 2px solid #3b82f6;
  box-shadow: 0 0 20px rgba(59, 130, 246, 0.5);
}
```

### 2. Generous White Space

**Spacing Scale:**
```typescript
const SPACING = {
  xs: 4,   // Tight grouping
  sm: 8,   // Related elements
  md: 16,  // Section padding
  lg: 24,  // Between sections
  xl: 48,  // Major sections
  '2xl': 96 // Page sections
} as const;
```

**Rule:** When in doubt, add more space between unrelated elements.

### 3. Typography Hierarchy

```css
/* Display - Hero sections only */
.text-display {
  font-size: clamp(2.5rem, 5vw, 4rem); /* 40-64px */
  font-weight: 600;
  letter-spacing: -0.03em;
  line-height: 1.1;
}

/* Heading 1 - Page titles */
.text-h1 {
  font-size: clamp(1.75rem, 3vw, 2.5rem); /* 28-40px */
  font-weight: 600;
  letter-spacing: -0.02em;
  line-height: 1.2;
}

/* Heading 2 - Section titles */
.text-h2 {
  font-size: 1.5rem; /* 24px */
  font-weight: 600;
  letter-spacing: -0.015em;
  line-height: 1.3;
}

/* Body - Default text */
.text-body {
  font-size: 0.9375rem; /* 15px - slightly smaller than 16px */
  font-weight: 400;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.7);
}

/* Label - Form labels, metadata */
.text-label {
  font-size: 0.8125rem; /* 13px */
  font-weight: 500;
  letter-spacing: 0.01em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.5);
}
```

### 4. Subtle Borders

```css
/* Primary borders - barely visible */
--border-primary: rgba(255, 255, 255, 0.08);

/* Hover borders - becomes noticeable */
--border-hover: rgba(255, 255, 255, 0.12);

/* Focus borders - clear but not aggressive */
--border-focus: rgba(255, 255, 255, 0.2);

/* Active/Selected borders - white */
--border-active: rgba(255, 255, 255, 0.4);
```

---

## Color System

### Monochrome Scale

```typescript
export const MONOCHROME = {
  black: '#000000',        // Canvas, backgrounds
  gray: {
    950: '#0A0A0A',       // Elevated surfaces (cards)
    900: '#171717',       // Hover states
    800: '#262626',       // Pressed states
    700: '#404040',       // Disabled backgrounds
    600: '#525252',       // Borders (hover)
    500: '#737373',       // Muted text
    400: '#A3A3A3',       // Secondary text
    300: '#D4D4D4',       // Primary text (on dark)
    200: '#E5E5E5',       // Headings
    100: '#F5F5F5',       // High-emphasis text
    50: '#FAFAFA',        // Pure white alternative
  },
  white: '#FFFFFF',       // Text, icons, emphasis
} as const;
```

### Accent Colors (Use Sparingly)

```typescript
export const ACCENTS = {
  // Primary - Blue (links, primary actions)
  blue: {
    DEFAULT: '#0070F3',   // Vercel blue
    hover: '#0761D1',     // Darker on hover
    light: '#3291FF',     // Light variant
    dark: '#0051BC',      // Dark variant
  },

  // Success - Green (confirmations, success states)
  green: {
    DEFAULT: '#10A37F',   // OpenAI teal
    hover: '#0E8C6C',     // Darker
    light: '#1AB88C',     // Lighter
  },

  // Warning - Amber (alerts, warnings)
  amber: {
    DEFAULT: '#F59E0B',
    hover: '#D97706',
  },

  // Error - Red (errors, destructive actions)
  red: {
    DEFAULT: '#EF4444',
    hover: '#DC2626',
  }
} as const;
```

### Usage Guidelines

```tsx
// ✅ Good - Monochrome with blue accent
<Card className="bg-black border border-white/10">
  <h3 className="text-white">Project Name</h3>
  <p className="text-white/60">Description here</p>
  <Button className="bg-blue text-white">View Project</Button>
</Card>

// ❌ Avoid - Too many colors
<Card className="bg-gradient-to-br from-blue-500 to-purple-600">
  <h3 className="text-yellow-400">Project Name</h3>
  <p className="text-pink-300">Description here</p>
  <Button className="bg-green-500">View Project</Button>
</Card>
```

---

## Typography

### Font Stack

**Primary (Geist Sans):**
```css
font-family: 'Geist Sans', -apple-system, BlinkMacSystemFont,
             'Segoe UI', 'Helvetica Neue', Arial, sans-serif;
```

**Monospace (Geist Mono):**
```css
font-family: 'Geist Mono', 'SF Mono', 'Roboto Mono',
             Consolas, Monaco, monospace;
```

### Size Scale (Refined)

```typescript
export const FONT_SIZES = {
  xs: '0.75rem',      // 12px - Tiny labels
  sm: '0.8125rem',    // 13px - Small labels
  base: '0.9375rem',  // 15px - Body text (not 16px!)
  lg: '1.0625rem',    // 17px - Large body
  xl: '1.25rem',      // 20px - Subheadings
  '2xl': '1.5rem',    // 24px - Headings
  '3xl': '1.875rem',  // 30px - Large headings
  '4xl': '2.25rem',   // 36px - Display
  '5xl': '3rem',      // 48px - Hero
  '6xl': '3.75rem',   // 60px - Large hero
} as const;
```

### Weight Scale

```typescript
export const FONT_WEIGHTS = {
  normal: 400,    // Body text
  medium: 500,    // Subtle emphasis
  semibold: 600,  // Headings, buttons
  bold: 700,      // Rarely used
} as const;
```

### Line Height Guidelines

```typescript
export const LINE_HEIGHTS = {
  tight: 1.1,     // Display text, large headings
  snug: 1.2,      // H1, H2
  normal: 1.5,    // Body text
  relaxed: 1.6,   // Long-form content
  loose: 1.8,     // Very spacious paragraphs
} as const;
```

### Letter Spacing

```typescript
export const LETTER_SPACING = {
  tighter: '-0.03em',  // Large display text
  tight: '-0.02em',    // Headings
  normal: '0',         // Body text
  wide: '0.01em',      // Labels
  wider: '0.025em',    // All-caps labels
} as const;
```

---

## Layout Patterns

### 1. Container Widths

```typescript
export const CONTAINER_WIDTHS = {
  narrow: '640px',   // Single column content
  default: '1120px', // Main content area
  wide: '1400px',    // Dashboard layouts
  full: '100%',      // Edge-to-edge
} as const;
```

### 2. Grid Systems

**Main Content Grid:**
```css
.grid-main {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 1.5rem; /* 24px */
  max-width: 1120px;
  margin: 0 auto;
  padding: 0 1.5rem;
}

/* Responsive breakpoints */
@media (max-width: 768px) {
  .grid-main {
    grid-template-columns: 1fr;
    gap: 1rem; /* 16px */
    padding: 0 1rem;
  }
}
```

**Card Grid:**
```css
.grid-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 1rem; /* 16px - tighter for cards */
}
```

### 3. Sidebar Layouts

```css
.layout-sidebar {
  display: grid;
  grid-template-columns: 240px 1fr;
  gap: 2rem; /* 32px */
  min-height: 100vh;
}

@media (max-width: 1024px) {
  .layout-sidebar {
    grid-template-columns: 1fr;
  }
}
```

### 4. Stack Spacing

```tsx
// Vertical stack component
export const Stack = ({ gap = 'md', children }: StackProps) => {
  const gaps = {
    xs: 'gap-1',   // 4px
    sm: 'gap-2',   // 8px
    md: 'gap-4',   // 16px
    lg: 'gap-6',   // 24px
    xl: 'gap-12',  // 48px
  };

  return (
    <div className={`flex flex-col ${gaps[gap]}`}>
      {children}
    </div>
  );
};
```

---

## Component Library

### 1. Buttons

```tsx
// Primary Button - High emphasis actions
<button className="
  bg-white text-black
  px-4 py-2
  rounded-md
  font-medium text-sm
  transition-all duration-150
  hover:bg-white/90
  active:scale-[0.98]
  focus-visible:ring-2 ring-white/50 ring-offset-2 ring-offset-black
">
  Get Started
</button>

// Secondary Button - Medium emphasis
<button className="
  bg-white/10 text-white
  px-4 py-2
  rounded-md
  font-medium text-sm
  transition-all duration-150
  hover:bg-white/15
  active:scale-[0.98]
">
  Learn More
</button>

// Ghost Button - Low emphasis
<button className="
  text-white/60
  px-4 py-2
  rounded-md
  font-medium text-sm
  transition-all duration-150
  hover:text-white hover:bg-white/5
  active:scale-[0.98]
">
  Cancel
</button>
```

### 2. Cards

```tsx
// Standard Card
<div className="
  bg-black
  border border-white/10
  rounded-lg
  p-6
  transition-all duration-200
  hover:border-white/20
">
  <h3 className="text-lg font-semibold text-white mb-2">
    Card Title
  </h3>
  <p className="text-sm text-white/60">
    Card description goes here.
  </p>
</div>

// Elevated Card
<div className="
  bg-[#0A0A0A]
  border border-white/10
  rounded-lg
  p-6
  shadow-lg
">
  {/* Content */}
</div>

// Interactive Card
<button className="
  w-full text-left
  bg-black
  border border-white/10
  rounded-lg
  p-6
  transition-all duration-200
  hover:border-white/20 hover:bg-[#0A0A0A]
  active:scale-[0.99]
  focus-visible:ring-2 ring-white/50 ring-offset-2 ring-offset-black
">
  {/* Content */}
</button>
```

### 3. Inputs

```tsx
// Text Input
<input
  type="text"
  className="
    w-full
    bg-black
    border border-white/10
    rounded-md
    px-4 py-2
    text-sm text-white
    placeholder:text-white/40
    transition-all duration-150
    hover:border-white/20
    focus:border-white/40 focus:outline-none focus:ring-2 ring-white/20
  "
  placeholder="Enter your email"
/>

// Textarea
<textarea
  className="
    w-full
    bg-black
    border border-white/10
    rounded-md
    px-4 py-3
    text-sm text-white
    placeholder:text-white/40
    resize-none
    transition-all duration-150
    hover:border-white/20
    focus:border-white/40 focus:outline-none focus:ring-2 ring-white/20
  "
  rows={4}
  placeholder="Tell us more..."
/>
```

### 4. Badges & Pills

```tsx
// Status Badge
<span className="
  inline-flex items-center
  px-2 py-0.5
  rounded
  bg-white/10
  text-xs font-medium text-white/80
">
  Active
</span>

// Accent Badge (use sparingly)
<span className="
  inline-flex items-center
  px-2 py-0.5
  rounded
  bg-blue-500/10
  text-xs font-medium text-blue-400
  border border-blue-500/20
">
  New
</span>
```

### 5. Navigation

```tsx
// Top Navigation
<nav className="
  fixed top-0 left-0 right-0
  h-16
  border-b border-white/10
  bg-black/80 backdrop-blur-md
  z-50
">
  <div className="container h-full flex items-center justify-between">
    {/* Logo */}
    <div className="text-lg font-semibold text-white">
      Buffalo Projects
    </div>

    {/* Links */}
    <div className="flex items-center gap-6">
      <a className="text-sm text-white/60 hover:text-white transition-colors">
        Projects
      </a>
      <a className="text-sm text-white/60 hover:text-white transition-colors">
        Resources
      </a>
    </div>
  </div>
</nav>

// Sidebar Navigation
<aside className="
  w-60
  min-h-screen
  border-r border-white/10
  bg-black
  p-4
">
  <nav className="flex flex-col gap-1">
    <a className="
      px-3 py-2
      rounded-md
      text-sm font-medium
      text-white/60
      transition-all duration-150
      hover:text-white hover:bg-white/5
    ">
      Dashboard
    </a>
    <a className="
      px-3 py-2
      rounded-md
      text-sm font-medium
      text-white bg-white/10
    ">
      Projects
    </a>
  </nav>
</aside>
```

---

## Animation Principles

### 1. Speed Matters

```typescript
export const DURATIONS = {
  instant: 0,        // No animation (reduced motion)
  fast: 150,         // Micro-interactions (hover, focus)
  normal: 200,       // Standard transitions
  slow: 300,         // Complex animations
  deliberate: 500,   // Emphasize change
} as const;
```

### 2. Easing Functions

```typescript
export const EASINGS = {
  // Default - smooth and natural
  default: 'cubic-bezier(0.4, 0, 0.2, 1)',

  // In - starts slow
  in: 'cubic-bezier(0.4, 0, 1, 1)',

  // Out - ends slow (best for UI)
  out: 'cubic-bezier(0, 0, 0.2, 1)',

  // InOut - smooth both ends
  inOut: 'cubic-bezier(0.4, 0, 0.2, 1)',

  // Sharp - mechanical feel (avoid)
  sharp: 'cubic-bezier(0.4, 0, 0.6, 1)',
} as const;
```

### 3. Animation Types

```tsx
// Fade In
<motion.div
  initial={{ opacity: 0 }}
  animate={{ opacity: 1 }}
  transition={{ duration: 0.2, ease: [0, 0, 0.2, 1] }}
>
  {children}
</motion.div>

// Slide Up
<motion.div
  initial={{ opacity: 0, y: 8 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.2, ease: [0, 0, 0.2, 1] }}
>
  {children}
</motion.div>

// Scale (use sparingly)
<motion.button
  whileTap={{ scale: 0.98 }}
  transition={{ duration: 0.1 }}
>
  Click Me
</motion.button>
```

### 4. Loading States

```tsx
// Skeleton Loader
<div className="animate-pulse space-y-4">
  <div className="h-4 bg-white/10 rounded w-3/4" />
  <div className="h-4 bg-white/10 rounded w-1/2" />
</div>

// Spinner (use rarely - prefer skeleton)
<svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24">
  <circle
    className="opacity-25"
    cx="12"
    cy="12"
    r="10"
    stroke="currentColor"
    strokeWidth="4"
  />
  <path
    className="opacity-75"
    fill="currentColor"
    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
  />
</svg>
```

---

## Interaction Patterns

### 1. Hover States

```css
/* Subtle hover - default for most elements */
.hover-subtle {
  transition: all 150ms ease-out;
}
.hover-subtle:hover {
  background-color: rgba(255, 255, 255, 0.05);
}

/* Border hover - cards and containers */
.hover-border {
  border: 1px solid rgba(255, 255, 255, 0.1);
  transition: border-color 150ms ease-out;
}
.hover-border:hover {
  border-color: rgba(255, 255, 255, 0.2);
}

/* Text hover - links and navigation */
.hover-text {
  color: rgba(255, 255, 255, 0.6);
  transition: color 150ms ease-out;
}
.hover-text:hover {
  color: rgba(255, 255, 255, 1);
}
```

### 2. Focus States

```css
/* Keyboard focus - WCAG AAA compliant */
.focus-visible {
  outline: 2px solid rgba(255, 255, 255, 0.5);
  outline-offset: 2px;
}

/* Focus ring with offset */
.focus-ring {
  box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.2);
  outline: 2px solid rgba(255, 255, 255, 0.5);
  outline-offset: 2px;
}
```

### 3. Active States

```css
/* Button press */
.active-scale {
  transform: scale(0.98);
  transition: transform 100ms ease-out;
}

/* Selected state */
.selected {
  background-color: rgba(255, 255, 255, 0.1);
  border-color: rgba(255, 255, 255, 0.4);
}
```

### 4. Disabled States

```css
.disabled {
  opacity: 0.4;
  cursor: not-allowed;
  pointer-events: none;
}
```

---

## Real-World Examples

### YC Application Form Style

```tsx
<form className="max-w-2xl mx-auto space-y-8">
  {/* Section */}
  <div className="space-y-4">
    <label className="block text-sm font-medium text-white/90">
      Project Name
      <input
        type="text"
        className="
          mt-2 w-full
          bg-black border border-white/10 rounded-md
          px-4 py-2.5
          text-white placeholder:text-white/40
          focus:border-white/40 focus:ring-2 ring-white/20
          transition-all duration-150
        "
        placeholder="Buffalo Innovation Hub"
      />
    </label>

    <label className="block text-sm font-medium text-white/90">
      One-line Description
      <input
        type="text"
        className="
          mt-2 w-full
          bg-black border border-white/10 rounded-md
          px-4 py-2.5
          text-white placeholder:text-white/40
          focus:border-white/40 focus:ring-2 ring-white/20
          transition-all duration-150
        "
        placeholder="Connecting Buffalo entrepreneurs with resources and mentors"
      />
    </label>
  </div>

  {/* Submit */}
  <button
    type="submit"
    className="
      w-full
      bg-white text-black
      px-6 py-3
      rounded-md
      font-semibold text-base
      transition-all duration-150
      hover:bg-white/90
      active:scale-[0.99]
    "
  >
    Save Changes
  </button>
</form>
```

### Linear-Style Task List

```tsx
<div className="space-y-1">
  {tasks.map(task => (
    <button
      key={task.id}
      className="
        w-full text-left
        flex items-center gap-3
        px-3 py-2
        rounded-md
        transition-all duration-150
        hover:bg-white/5
        group
      "
    >
      {/* Checkbox */}
      <div className="
        w-4 h-4
        border border-white/20 rounded
        group-hover:border-white/40
        transition-colors duration-150
      " />

      {/* Content */}
      <div className="flex-1">
        <p className="text-sm text-white/90">{task.title}</p>
        <p className="text-xs text-white/40">{task.project}</p>
      </div>

      {/* Meta */}
      <span className="text-xs text-white/40">{task.date}</span>
    </button>
  ))}
</div>
```

### Stripe-Style Dashboard Card

```tsx
<div className="
  bg-black
  border border-white/10
  rounded-lg
  p-6
  hover:border-white/20
  transition-all duration-200
">
  {/* Header */}
  <div className="flex items-center justify-between mb-4">
    <h3 className="text-sm font-medium text-white/60 uppercase tracking-wide">
      Total Projects
    </h3>
    <svg className="w-5 h-5 text-white/40">
      {/* Icon */}
    </svg>
  </div>

  {/* Metric */}
  <div className="mb-2">
    <p className="text-3xl font-semibold text-white">
      127
    </p>
  </div>

  {/* Change */}
  <div className="flex items-center gap-1">
    <span className="text-xs text-green-400">+12%</span>
    <span className="text-xs text-white/40">from last month</span>
  </div>
</div>
```

---

## Quick Reference

### Color Values

```typescript
// Core Colors
const COLORS = {
  black: '#000000',
  white: '#FFFFFF',
  gray50: 'rgba(255, 255, 255, 0.05)',
  gray100: 'rgba(255, 255, 255, 0.1)',
  gray200: 'rgba(255, 255, 255, 0.2)',
  gray400: 'rgba(255, 255, 255, 0.4)',
  gray600: 'rgba(255, 255, 255, 0.6)',
  gray800: 'rgba(255, 255, 255, 0.8)',

  blue: '#0070F3',      // Vercel blue
  green: '#10A37F',     // OpenAI teal
  red: '#EF4444',       // Error red
  amber: '#F59E0B',     // Warning amber
};
```

### Common Patterns

```css
/* Card */
.card {
  background: #000;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 0.5rem;
  padding: 1.5rem;
}

/* Input */
.input {
  background: #000;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 0.375rem;
  padding: 0.5rem 1rem;
  font-size: 0.9375rem;
}

/* Button Primary */
.btn-primary {
  background: #fff;
  color: #000;
  border-radius: 0.375rem;
  padding: 0.5rem 1rem;
  font-weight: 500;
  font-size: 0.875rem;
}

/* Button Secondary */
.btn-secondary {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
  border-radius: 0.375rem;
  padding: 0.5rem 1rem;
  font-weight: 500;
  font-size: 0.875rem;
}
```

---

## Resources

### Inspiration

- **Vercel** - vercel.com (Perfect monochrome, minimal borders)
- **Linear** - linear.app (Elegant task management UI)
- **Stripe** - stripe.com/docs (Clear documentation design)
- **Railway** - railway.app (Dark mode excellence)
- **Cal.com** - cal.com (Open source YC style)

### Tools

- **Geist Font** - vercel.com/font (Use this!)
- **Radix UI** - radix-ui.com (Unstyled primitives)
- **Tailwind CSS** - tailwindcss.com (Utility classes)
- **Framer Motion** - framer.com/motion (Animations)

---

## Checklist

Use this checklist when building new features:

- [ ] Pure black background (#000000)
- [ ] High contrast text (white or white/60)
- [ ] Borders at 0.08-0.12 opacity
- [ ] Generous spacing between sections (24px+)
- [ ] Font size 15px for body (not 16px)
- [ ] Letter spacing on headings (-0.02em)
- [ ] Transitions at 150-200ms
- [ ] Focus states with visible rings
- [ ] Hover states that add white/5 or lighten border
- [ ] Active states with scale(0.98)
- [ ] One accent color used sparingly
- [ ] No gradients (except subtle backgrounds)
- [ ] No heavy shadows
- [ ] No unnecessary animations

---

**Remember:** The best interface is the one you don't notice. Make it fast, make it clear, get out of the way.

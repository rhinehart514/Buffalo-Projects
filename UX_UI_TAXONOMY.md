# 🏗️ Buffalo Projects - Complete UX/UI Taxonomy & Implementation Plan

**Created:** November 5, 2025
**Status:** Master Design System Blueprint
**Version:** 2.0 (Post-Ruthless Audit)

---

## 📐 DESIGN SYSTEM ARCHITECTURE

### Philosophy

> "Vercel-level polish meets Buffalo grit. Every interaction should feel instant, purposeful, and delightful. The design system should be invisible to users but obvious to developers."

### Core Principles

1. **Speed First** - Every interaction feels instantaneous (< 100ms perceived)
2. **Progressive Disclosure** - Show what matters now, reveal complexity as needed
3. **Celebration Over Judgment** - Encourage action, never shame empty states
4. **Local Pride** - Buffalo identity without being cheesy
5. **Build in Public** - Transparency in every interaction

---

## 🎨 DESIGN TOKENS

### Color System (HSL for Programmatic Control)

```typescript
// src/config/design-tokens/colors.ts
export const colors = {
  // Backgrounds (layered depth)
  background: {
    primary: "hsl(0 0% 0%)", // #000000 - Canvas base
    secondary: "hsl(0 0% 7%)", // #121212 - Cards
    tertiary: "hsl(0 0% 11%)", // #1C1C1C - Elevated
    quaternary: "hsl(0 0% 15%)", // #262626 - Hover states
    overlay: "hsla(0 0% 0% / 0.8)", // Modals/dialogs
  },

  // Foregrounds (text hierarchy)
  foreground: {
    primary: "hsl(0 0% 100%)", // #FFFFFF - Headlines
    secondary: "hsl(0 0% 70%)", // #B3B3B3 - Body text
    tertiary: "hsl(0 0% 53%)", // #878787 - Muted text
    quaternary: "hsl(0 0% 40%)", // #666666 - Placeholder
    disabled: "hsl(0 0% 25%)", // #404040 - Disabled text
  },

  // Borders (structure)
  border: {
    default: "hsl(0 0% 20%)", // #333333 - Default borders
    hover: "hsl(0 0% 30%)", // #4D4D4D - Hover borders
    focus: "hsl(220 100% 50%)", // #0066FF - Focus rings
    active: "hsl(220 100% 60%)", // #3385FF - Active state
  },

  // Brand (Buffalo blue + accents)
  brand: {
    primary: "hsl(220 100% 50%)", // #0066FF - Primary CTA
    secondary: "hsl(220 80% 45%)", // #1A5CCC - Secondary
    tertiary: "hsl(220 60% 40%)", // #3352A3 - Tertiary
    buffalo: "hsl(30 100% 50%)", // #FF8800 - Buffalo orange accent
  },

  // Semantic (status colors)
  semantic: {
    success: {
      default: "hsl(142 76% 36%)", // #16A34A - Success green
      background: "hsl(142 76% 36% / 0.1)",
      border: "hsl(142 76% 36% / 0.3)",
    },
    warning: {
      default: "hsl(38 92% 50%)", // #F59E0B - Warning amber
      background: "hsl(38 92% 50% / 0.1)",
      border: "hsl(38 92% 50% / 0.3)",
    },
    error: {
      default: "hsl(0 84% 60%)", // #EF4444 - Error red
      background: "hsl(0 84% 60% / 0.1)",
      border: "hsl(0 84% 60% / 0.3)",
    },
    info: {
      default: "hsl(220 100% 50%)", // #0066FF - Info blue
      background: "hsl(220 100% 50% / 0.1)",
      border: "hsl(220 100% 50% / 0.3)",
    },
  },

  // Interactive states
  interactive: {
    hover: "hsl(220 100% 55%)", // Slightly lighter blue
    active: "hsl(220 100% 45%)", // Slightly darker blue
    focus: "hsl(220 100% 50% / 0.5)", // Focus ring
    disabled: "hsl(0 0% 25%)", // Grayed out
  },
};
```

### Spacing Scale (4px Base Grid)

```typescript
// src/config/design-tokens/spacing.ts
export const spacing = {
  0: "0", // 0px
  1: "0.25rem", // 4px
  2: "0.5rem", // 8px
  3: "0.75rem", // 12px
  4: "1rem", // 16px
  5: "1.25rem", // 20px
  6: "1.5rem", // 24px
  8: "2rem", // 32px
  10: "2.5rem", // 40px
  12: "3rem", // 48px
  16: "4rem", // 64px
  20: "5rem", // 80px
  24: "6rem", // 96px
  32: "8rem", // 128px
  40: "10rem", // 160px
  48: "12rem", // 192px
  64: "16rem", // 256px
};
```

### Typography System

```typescript
// src/config/design-tokens/typography.ts
export const typography = {
  fontFamily: {
    sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
    mono: ["JetBrains Mono", "Menlo", "Monaco", "monospace"],
  },

  fontSize: {
    xs: ["0.75rem", { lineHeight: "1rem", letterSpacing: "0.02em" }], // 12px/16px
    sm: ["0.875rem", { lineHeight: "1.25rem", letterSpacing: "0.01em" }], // 14px/20px
    base: ["1rem", { lineHeight: "1.5rem", letterSpacing: "0" }], // 16px/24px
    lg: ["1.125rem", { lineHeight: "1.75rem", letterSpacing: "-0.01em" }], // 18px/28px
    xl: ["1.25rem", { lineHeight: "1.75rem", letterSpacing: "-0.01em" }], // 20px/28px
    "2xl": ["1.5rem", { lineHeight: "2rem", letterSpacing: "-0.02em" }], // 24px/32px
    "3xl": ["1.875rem", { lineHeight: "2.25rem", letterSpacing: "-0.02em" }], // 30px/36px
    "4xl": ["2.25rem", { lineHeight: "2.5rem", letterSpacing: "-0.03em" }], // 36px/40px
    "5xl": ["3rem", { lineHeight: "3rem", letterSpacing: "-0.03em" }], // 48px/48px
    "6xl": ["3.75rem", { lineHeight: "1", letterSpacing: "-0.04em" }], // 60px/60px
    "7xl": ["4.5rem", { lineHeight: "1", letterSpacing: "-0.04em" }], // 72px/72px
  },

  fontWeight: {
    normal: "400",
    medium: "500",
    semibold: "600",
    bold: "700",
  },
};
```

### Motion Design Principles

```typescript
// src/config/design-tokens/motion.ts
export const motion = {
  // Duration (based on distance traveled)
  duration: {
    instant: "0ms", // Instant feedback
    fast: "150ms", // Micro-interactions
    base: "250ms", // Default transitions
    slow: "400ms", // Complex animations
    slower: "600ms", // Page transitions
  },

  // Easing (natural motion curves)
  easing: {
    // Accelerate out (elements entering)
    out: "cubic-bezier(0, 0, 0.2, 1)", // ease-out

    // Decelerate in (elements exiting)
    in: "cubic-bezier(0.4, 0, 1, 1)", // ease-in

    // Smooth both ways (elements moving)
    inOut: "cubic-bezier(0.4, 0, 0.2, 1)", // ease-in-out

    // Spring (playful interactions)
    spring: "cubic-bezier(0.34, 1.56, 0.64, 1)", // Slight overshoot

    // Sharp (precise movements)
    sharp: "cubic-bezier(0.4, 0, 0.6, 1)", // Material design
  },

  // Presets for common patterns
  transitions: {
    fade: {
      duration: "150ms",
      easing: "cubic-bezier(0, 0, 0.2, 1)",
    },
    scale: {
      duration: "200ms",
      easing: "cubic-bezier(0.34, 1.56, 0.64, 1)",
    },
    slide: {
      duration: "250ms",
      easing: "cubic-bezier(0.4, 0, 0.2, 1)",
    },
    morph: {
      duration: "400ms",
      easing: "cubic-bezier(0.4, 0, 0.2, 1)",
    },
  },
};
```

### Shadows (Depth Layers)

```typescript
// src/config/design-tokens/shadows.ts
export const shadows = {
  // Elevation levels (z-index visual representation)
  xs: "0 1px 2px 0 hsl(0 0% 0% / 0.05)", // Subtle lift
  sm: "0 1px 3px 0 hsl(0 0% 0% / 0.1), 0 1px 2px -1px hsl(0 0% 0% / 0.1)", // Cards
  md: "0 4px 6px -1px hsl(0 0% 0% / 0.1), 0 2px 4px -2px hsl(0 0% 0% / 0.1)", // Dropdowns
  lg: "0 10px 15px -3px hsl(0 0% 0% / 0.1), 0 4px 6px -4px hsl(0 0% 0% / 0.1)", // Modals
  xl: "0 20px 25px -5px hsl(0 0% 0% / 0.1), 0 8px 10px -6px hsl(0 0% 0% / 0.1)", // Popovers
  "2xl": "0 25px 50px -12px hsl(0 0% 0% / 0.25)", // Max elevation

  // Colored shadows (for brand interactions)
  brand: {
    sm: "0 0 0 3px hsl(220 100% 50% / 0.1)", // Focus ring
    md: "0 4px 12px hsl(220 100% 50% / 0.2)", // Button hover
    lg: "0 8px 24px hsl(220 100% 50% / 0.3)", // Active state
  },

  // Inner shadows (for pressed states)
  inner: "inset 0 2px 4px 0 hsl(0 0% 0% / 0.05)",
};
```

### Border Radius (Rounding Hierarchy)

```typescript
// src/config/design-tokens/radius.ts
export const radius = {
  none: "0", // Square (tables, grids)
  xs: "0.125rem", // 2px (tight elements)
  sm: "0.25rem", // 4px (inputs, badges)
  md: "0.375rem", // 6px (buttons, cards)
  lg: "0.5rem", // 8px (modals, dialogs)
  xl: "0.75rem", // 12px (large cards)
  "2xl": "1rem", // 16px (feature sections)
  "3xl": "1.5rem", // 24px (hero elements)
  full: "9999px", // Fully rounded (avatars, pills)
};
```

---

## 🧩 COMPONENT TAXONOMY

### 1. Atoms (Primitives)

#### Button System

```typescript
// src/components/ui/button.tsx
type ButtonVariant =
  | 'primary'     // Brand blue, high emphasis
  | 'secondary'   // Gray, medium emphasis
  | 'ghost'       // Transparent, low emphasis
  | 'danger'      // Red, destructive actions
  | 'success'     // Green, confirmations
  | 'outline'     // Outlined, secondary actions

type ButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

interface ButtonProps {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  disabled?: boolean
  leftIcon?: ReactNode
  rightIcon?: ReactNode
  fullWidth?: boolean
  as?: 'button' | 'a' | 'Link'
}

// States & Interactions
- Default: Solid background, clear text
- Hover: Scale 1.02, shadow increase, brightness +5%
- Active: Scale 0.98, shadow decrease, brightness -5%
- Focus: Ring 3px, offset 2px, brand color
- Loading: Spinner + disabled state, maintain width
- Disabled: Opacity 50%, cursor not-allowed, no hover
```

#### Input System

```typescript
// src/components/ui/input.tsx
type InputVariant = 'default' | 'filled' | 'outlined'
type InputSize = 'sm' | 'md' | 'lg'
type InputState = 'default' | 'error' | 'success' | 'disabled'

interface InputProps {
  variant?: InputVariant
  size?: InputSize
  state?: InputState
  label?: string
  hint?: string
  error?: string
  prefix?: ReactNode  // Icon or text before input
  suffix?: ReactNode  // Icon or text after input
  clearable?: boolean // Show X to clear
  maxLength?: number
  showCount?: boolean // Show character count
}

// States & Interactions
- Default: Border subtle, no background
- Focus: Border bright, ring 2px, label moves up
- Hover: Border +10% brightness
- Error: Red border, red ring, error message below
- Success: Green border, checkmark suffix
- Disabled: Grayed out, cursor not-allowed
```

#### Typography Components

```typescript
// src/components/ui/text.tsx
type TextVariant = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'body' | 'caption' | 'overline'
type TextWeight = 'normal' | 'medium' | 'semibold' | 'bold'
type TextAlign = 'left' | 'center' | 'right' | 'justify'

// Gradient text for special emphasis
<GradientText from="blue-500" to="purple-500">
  Featured headline
</GradientText>
```

#### Icon System

```typescript
// src/components/ui/icon.tsx
type IconSize = "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
type IconColor = keyof typeof colors; // From design tokens

// All icons from lucide-react with consistent sizing
// Custom Buffalo-specific icons in /public/icons/
```

### 2. Molecules (Compound Components)

#### Card System

```typescript
// src/components/ui/card.tsx
type CardVariant = 'default' | 'bordered' | 'elevated' | 'interactive'

interface CardProps {
  variant?: CardVariant
  clickable?: boolean
  header?: ReactNode
  footer?: ReactNode
  badge?: BadgeProps
  image?: string
}

// Interactions
- Hover (if clickable): Lift 4px, shadow increase, border glow
- Click: Scale 0.99 → 1.0 spring animation
- Focus: Ring outline

// Card Compositions
<ProjectCard />      // Project gallery cards
<ResourceCard />     // Resource directory cards
<CanvasBlockCard />  // BMC grid cells
<StatsCard />        // Metric displays
```

#### Form Field Group

```typescript
// src/components/ui/form-field.tsx
<FormField
  label="Project Name"
  hint="Choose something memorable"
  error={errors.name}
  required
>
  <Input {...register('name')} />
</FormField>

// Features
- Label with required indicator
- Hint text (help text)
- Error message with icon
- Success state with checkmark
- Animated transitions between states
```

#### Toast Notification

```typescript
// src/components/ui/toast.tsx
type ToastVariant = 'default' | 'success' | 'warning' | 'error' | 'info'
type ToastPosition = 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right'

interface ToastProps {
  variant?: ToastVariant
  title: string
  description?: string
  action?: { label: string; onClick: () => void }
  duration?: number // ms, or 0 for persistent
  closable?: boolean
}

// Animation
- Enter: Slide in from edge + fade
- Exit: Slide out to edge + fade
- Stacking: Push existing toasts
```

#### Modal/Dialog System

```typescript
// src/components/ui/dialog.tsx
type DialogSize = 'sm' | 'md' | 'lg' | 'xl' | 'full'

interface DialogProps {
  size?: DialogSize
  title: string
  description?: string
  showClose?: boolean
  closeOnOverlayClick?: boolean
  footer?: ReactNode
}

// Animations
- Backdrop: Fade in blur
- Content: Scale 0.95 → 1.0 + fade in
- Close: Reverse animations
```

#### Progress Indicators

```typescript
// src/components/ui/progress.tsx

// Linear Progress Bar
<ProgressBar value={60} max={100} variant="success" />

// Circular Progress Ring (for completion %)
<ProgressRing
  value={3}
  max={9}
  size="lg"
  showLabel
  label="3/9 complete"
/>

// Skeleton Loader
<Skeleton variant="text" lines={3} />
<Skeleton variant="card" />
<Skeleton variant="avatar" />
```

### 3. Organisms (Complex Components)

#### Navigation System

##### Top Navigation Bar

```typescript
// src/components/navigation/TopNav.tsx
<TopNav>
  <TopNav.Logo />
  <TopNav.Links>
    <NavLink href="/projects">Projects</NavLink>
    <NavLink href="/resources">Resources</NavLink>
    <NavLink href="/about">About</NavLink>
  </TopNav.Links>
  <TopNav.Actions>
    <NotificationDropdown />
    <UserMenu />
    <Button variant="primary">Get Started</Button>
  </TopNav.Actions>
  <TopNav.MobileMenu />
</TopNav>

// Features
- Sticky on scroll with backdrop blur
- Active link indicator (underline with slide animation)
- Mobile: Hamburger → full-screen menu with slide-in
- Search shortcut indicator (⌘K)
```

##### Workspace Sidebar

```typescript
// src/components/workspace/WorkspaceSidebar.tsx
<WorkspaceSidebar>
  <SidebarHeader>
    <ProjectName editable />
    <ProjectCode />
    <CollapseButton />
  </SidebarHeader>

  <SidebarProgress>
    <CircularProgress value={8} label="8% Complete" />
    <MetricRow icon="pivots" value={0} />
    <MetricRow icon="versions" value={0} />
  </SidebarProgress>

  <SidebarNav>
    <NavItem icon="layout" label="Overview" />
    <NavItem icon="grid" label="Canvas" active />
    <NavItem icon="book" label="Journal" badge={3} />
    <NavItem icon="git-branch" label="Pivots" />
    <NavItem icon="file" label="Documents" />
    <NavItem icon="share" label="Share" />
  </SidebarNav>

  <SidebarActions>
    <QuickAction icon="camera" label="Snapshot" />
    <QuickAction icon="save" label="Save Now" />
  </SidebarActions>

  <SidebarFooter>
    <LastSaved timestamp={timestamp} />
    <SettingsButton />
  </SidebarFooter>
</WorkspaceSidebar>

// Interactions
- Collapsible (icons only when collapsed)
- Active item has glow background + indicator
- Hover shows tooltip when collapsed
- Smooth width transition (300ms ease-out)
```

#### Business Model Canvas Grid

```typescript
// src/components/workspace/BusinessModelCanvas.tsx
<BMCGrid>
  {/* ROW 1 */}
  <BMCBlock
    id="keyPartners"
    title="Key Partners"
    rowSpan={2}
    colSpan={1}
    priority="medium"
  />
  <BMCBlock
    id="keyActivities"
    title="Key Activities"
    rowSpan={1}
    colSpan={1}
    priority="high"
  />
  <BMCBlock
    id="valuePropositions"
    title="Value Propositions"
    rowSpan={2}
    colSpan={1}
    priority="critical"
    featured // Highlighted with glow
  />
  <BMCBlock
    id="customerRelationships"
    title="Customer Relationships"
    rowSpan={1}
    colSpan={1}
    priority="high"
  />
  <BMCBlock
    id="customerSegments"
    title="Customer Segments"
    rowSpan={2}
    colSpan={1}
    priority="critical"
  />

  {/* ROW 2 */}
  <BMCBlock
    id="keyResources"
    title="Key Resources"
    colSpan={1}
    priority="medium"
  />
  <BMCBlock
    id="channels"
    title="Channels"
    colSpan={1}
    priority="high"
  />

  {/* ROW 3 - Full Width */}
  <BMCBlock
    id="costStructure"
    title="Cost Structure"
    colSpan={5}
    priority="medium"
  />

  {/* ROW 4 - Full Width */}
  <BMCBlock
    id="revenueStreams"
    title="Revenue Streams"
    colSpan={5}
    priority="critical"
  />
</BMCGrid>

// Desktop Grid: CSS Grid with 5 columns
// Mobile: Stacked priority order (Value Props → Customers → Revenue → etc.)

// BMCBlock Component
<BMCBlock>
  <BlockHeader>
    <Title />
    <CompletionBadge /> {/* Green checkmark when filled */}
    <AIButton /> {/* Show on hover */}
    <EvidenceButton count={2} /> {/* Show on hover */}
  </BlockHeader>

  <BlockContent>
    {editing ? (
      <Textarea autoExpand /> {/* Grows with content */}
    ) : (
      <ReadOnlyText withPlaceholder />
    )}
  </BlockContent>

  <BlockFooter>
    <EvidenceCount />
    <ExpandButton /> {/* For mobile */}
  </BlockFooter>
</BMCBlock>

// Interactions
- Click to edit (textarea appears)
- Hover: AI + Evidence buttons fade in
- Focus: Glow border (critical = blue, high = purple, medium = gray)
- Complete: Checkmark animation (scale + fade)
- Empty: Pulsing placeholder on first visit
```

#### Project Gallery Grid

```typescript
// src/components/projects/ProjectGallery.tsx
<ProjectGallery>
  <GalleryHeader>
    <SearchBar />
    <FilterButton />
    <SortDropdown />
  </GalleryHeader>

  <GalleryFilters collapsed={!showFilters}>
    <FilterGroup label="Stage">
      <FilterChip value="idea" count={12} />
      <FilterChip value="building" count={8} />
    </FilterGroup>
    <FilterGroup label="Tags">
      <FilterChip value="ai" count={5} />
      <FilterChip value="saas" count={7} />
    </FilterGroup>
  </GalleryFilters>

  <GalleryGrid>
    {projects.map(project => (
      <ProjectCard
        key={project.id}
        project={project}
        onClick={() => router.push(`/p/${project.slug}`)}
      />
    ))}
  </GalleryGrid>

  <GalleryFooter>
    <LoadMoreButton />
    <ResultCount />
  </GalleryFooter>
</ProjectGallery>

// Grid Layout
- Desktop: 3 columns (repeat(3, 1fr))
- Tablet: 2 columns (repeat(2, 1fr))
- Mobile: 1 column (1fr)
- Gap: 24px (spacing-6)
```

#### Empty States System

```typescript
// src/components/ui/empty-state.tsx
<EmptyState
  icon={<Sparkles />}
  title="No projects yet"
  description="Be the first Buffalo builder to share your journey"
  primaryAction={{
    label: "Start your project",
    onClick: () => router.push('/local')
  }}
  secondaryAction={{
    label: "See how it works",
    onClick: () => setShowDemo(true)
  }}
  illustration="/illustrations/rocket.svg"
/>

// Variants
<EmptySearchState />     // "No results for X"
<EmptyFilterState />     // "Try different filters"
<EmptyContentState />    // "Start creating"
<LoadingState />         // Skeleton loaders
<ErrorState />           // "Something went wrong"
```

---

## 🎭 INTERACTION PATTERNS

### Page Transitions

```typescript
// src/components/layout/PageTransition.tsx
<AnimatePresence mode="wait">
  <motion.div
    key={pathname}
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -20 }}
    transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
  >
    {children}
  </motion.div>
</AnimatePresence>
```

### Staggered List Animation

```typescript
// src/components/ui/staggered-list.tsx
const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1
    }
  }
}

const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0 }
}

<motion.div variants={container} initial="hidden" animate="show">
  {items.map(item => (
    <motion.div key={item.id} variants={item}>
      {item.content}
    </motion.div>
  ))}
</motion.div>
```

### Hover Lift Pattern

```typescript
// Universal hover for interactive cards
<motion.div
  whileHover={{
    scale: 1.02,
    boxShadow: '0 8px 30px rgba(0,0,0,0.12)',
    borderColor: 'hsl(0 0% 30%)',
  }}
  whileTap={{ scale: 0.99 }}
  transition={{ duration: 0.2, ease: 'easeOut' }}
>
  <Card />
</motion.div>
```

### Loading State Pattern

```typescript
// Optimistic UI with loading fallback
<Button onClick={handleSave} loading={isSaving}>
  {isSaving ? (
    <>
      <Spinner className="mr-2" />
      Saving...
    </>
  ) : (
    <>
      <Check className="mr-2" />
      Save
    </>
  )}
</Button>
```

### Form Validation Pattern

```typescript
// Real-time validation with visual feedback
<FormField
  error={errors.email}
  success={isValidEmail && touched}
>
  <Input
    type="email"
    {...register('email', {
      required: 'Email is required',
      pattern: {
        value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
        message: 'Invalid email address'
      }
    })}
    suffix={
      isValidEmail && touched ? (
        <CheckCircle className="text-green-500" />
      ) : null
    }
  />
</FormField>
```

---

## 📱 RESPONSIVE BREAKPOINTS

```typescript
// src/config/design-tokens/breakpoints.ts
export const breakpoints = {
  // Mobile-first approach
  xs: '0px',        // < 640px
  sm: '640px',      // >= 640px (large phones, small tablets)
  md: '768px',      // >= 768px (tablets)
  lg: '1024px',     // >= 1024px (laptops, small desktops)
  xl: '1280px',     // >= 1280px (desktops)
  '2xl': '1536px',  // >= 1536px (large desktops)
}

// Usage in Tailwind
className="text-sm sm:text-base md:text-lg lg:text-xl"

// Workspace sidebar collapse points
- < 1024px: Sidebar auto-collapses to icon-only
- < 768px: Sidebar becomes slide-out drawer
- < 640px: Full-screen workspace mode
```

---

## 🏗️ PAGE LAYOUTS

### 1. Marketing Pages (Public)

#### Homepage (`/`)

```
┌─────────────────────────────────────┐
│   Top Nav (Logo, Links, CTA)       │
├─────────────────────────────────────┤
│                                     │
│         Hero Section                │
│   - Headline (large, gradient)      │
│   - Subheadline (value prop)        │
│   - CTA buttons                     │
│   - Social proof (X builders)       │
│                                     │
├─────────────────────────────────────┤
│                                     │
│    Featured Projects Section        │
│   [Card] [Card] [Card]              │
│                                     │
├─────────────────────────────────────┤
│                                     │
│    How It Works (3 steps)           │
│   1→ Create  2→ Build  3→ Share     │
│                                     │
├─────────────────────────────────────┤
│                                     │
│    Buffalo Resources CTA            │
│   "Discover local programs"         │
│                                     │
├─────────────────────────────────────┤
│   Footer (Links, Legal, Social)     │
└─────────────────────────────────────┘
```

#### Projects Gallery (`/projects`)

```
┌─────────────────────────────────────┐
│   Top Nav                           │
├─────────────────────────────────────┤
│   Hero + Search Bar                 │
│   "Track Buffalo's builders"        │
├─────────────────────────────────────┤
│ ┌─────────┬─────────────────────────┤
│ │ Filters │  Gallery Grid           │
│ │         │  [Card] [Card] [Card]   │
│ │ Stage   │  [Card] [Card] [Card]   │
│ │ Tags    │  [Card] [Card] [Card]   │
│ │ Sort    │                         │
│ │         │  [Load More Button]     │
│ └─────────┴─────────────────────────┤
├─────────────────────────────────────┤
│   Footer                            │
└─────────────────────────────────────┘
```

#### Public Project Detail (`/p/[slug]`)

```
┌─────────────────────────────────────┐
│   Top Nav                           │
├─────────────────────────────────────┤
│   Project Header                    │
│   - Name + Stage badge              │
│   - Owner info + avatar             │
│   - Share + Bookmark buttons        │
├─────────────────────────────────────┤
│   Tab Navigation                    │
│   Overview | Canvas | Updates       │
├─────────────────────────────────────┤
│   Content Area                      │
│   (Depends on active tab)           │
│                                     │
├─────────────────────────────────────┤
│   Comments Section                  │
│   - Add comment (with @mentions)    │
│   - Comment thread                  │
│                                     │
└─────────────────────────────────────┘
```

### 2. Application Pages (Authenticated)

#### Workspace Editor (`/project/[id]`)

```
┌─────────────┬───────────────────────┐
│             │   Top Bar             │
│  Sidebar    │   - Breadcrumbs       │
│             │   - Save indicator    │
│  [Nav]      │   - Share button      │
│  [Nav]      ├───────────────────────┤
│  [Nav]      │                       │
│  [Progress] │   Canvas Grid         │
│             │   (9-box BMC)         │
│  [Actions]  │                       │
│             │                       │
│  [Footer]   │                       │
│             │                       │
└─────────────┴───────────────────────┘

// Mobile: Sidebar becomes bottom nav or drawer
```

#### Local Studio (`/local`)

```
┌─────────────────────────────────────┐
│   Top Nav                           │
├─────────────────────────────────────┤
│   Hero: "Local Studio"              │
│   Subtitle: "Build offline, sync    │
│             when ready"             │
├─────────────────────────────────────┤
│   Actions Bar                       │
│   [Refresh] [New Project]           │
├─────────────────────────────────────┤
│   Project Cards                     │
│   ┌───────────┐ ┌───────────┐      │
│   │ LOCAL     │ │ LOCAL     │      │
│   │ Project A │ │ Project B │      │
│   │ Edited 2d │ │ Edited 5d │      │
│   └───────────┘ └───────────┘      │
│                                     │
│   [Sign in to sync] CTA             │
└─────────────────────────────────────┘
```

#### Sign In / Sign Up (`/signin`, `/signup`)

```
┌─────────────────────────────────────┐
│   Top Nav (minimal)                 │
├─────────────────────────────────────┤
│         ┌───────────────┐           │
│         │  Back Button  │           │
│         │               │           │
│         │  Logo         │           │
│         │  "Sign In"    │           │
│         │               │           │
│         │  [Email]      │           │
│         │  [Password]   │           │
│         │               │           │
│         │  [Sign In]    │           │
│         │               │           │
│         │  Divider      │           │
│         │               │           │
│         │  "Continue    │           │
│         │   without     │           │
│         │   account"    │           │
│         │               │           │
│         └───────────────┘           │
│                                     │
└─────────────────────────────────────┘
```

---

## 🎨 COMPONENT STATE MATRIX

### Button States

| State    | Visual                    | Cursor      | Animation          |
| -------- | ------------------------- | ----------- | ------------------ |
| Default  | Solid bg, clear text      | pointer     | -                  |
| Hover    | +5% brightness, shadow md | pointer     | Scale 1.02 (150ms) |
| Active   | -5% brightness, shadow sm | pointer     | Scale 0.98 (100ms) |
| Focus    | Ring 3px brand color      | pointer     | -                  |
| Loading  | Spinner, maintain width   | wait        | Spin animation     |
| Disabled | 50% opacity, grayscale    | not-allowed | -                  |

### Input States

| State    | Border          | Ring         | Suffix | Message                 |
| -------- | --------------- | ------------ | ------ | ----------------------- |
| Default  | border-default  | -            | -      | Hint text               |
| Focus    | border-focus    | ring-2       | -      | Hint text               |
| Hover    | border-hover    | -            | -      | Hint text               |
| Error    | border-error    | ring-error   | ❌     | Error message (red)     |
| Success  | border-success  | ring-success | ✓      | Success message (green) |
| Disabled | border-disabled | -            | -      | -                       |

### Card States

| State   | Border         | Shadow          | Transform        | Background   |
| ------- | -------------- | --------------- | ---------------- | ------------ |
| Default | border-default | shadow-sm       | -                | bg-secondary |
| Hover   | border-hover   | shadow-md       | translateY(-4px) | bg-secondary |
| Active  | border-active  | shadow-sm       | scale(0.99)      | bg-tertiary  |
| Focus   | border-focus   | shadow-brand-sm | -                | bg-secondary |

---

## 🚀 IMPLEMENTATION ROADMAP

### Phase 1: Foundation (Week 1)

**Goal:** Establish design system infrastructure

- [ ] **Day 1-2: Design Tokens**
  - [ ] Create `src/config/design-tokens/` directory
  - [ ] Implement colors.ts with HSL system
  - [ ] Implement spacing.ts with 4px grid
  - [ ] Implement typography.ts with scale
  - [ ] Implement motion.ts with easing curves
  - [ ] Update tailwind.config.ts to use tokens

- [ ] **Day 3-4: Core Components (Atoms)**
  - [ ] Button component with all variants
  - [ ] Input component with states
  - [ ] Text/Typography components
  - [ ] Icon system setup
  - [ ] Badge component
  - [ ] Storybook setup (optional but recommended)

- [ ] **Day 5: Testing & Documentation**
  - [ ] Write component tests
  - [ ] Document design tokens
  - [ ] Create component usage guide
  - [ ] Design review with team

### Phase 2: BMC Redesign (Week 2)

**Goal:** Fix the critical BMC accordion → grid issue

- [ ] **Day 1: BMC Grid Layout**
  - [ ] Build responsive CSS Grid (5 columns desktop)
  - [ ] Implement BMCBlock component
  - [ ] Add expand/collapse per block
  - [ ] Mobile stacked layout

- [ ] **Day 2: BMC Interactions**
  - [ ] Click to edit inline
  - [ ] Auto-expand textarea
  - [ ] Hover states (AI button, Evidence button)
  - [ ] Completion checkmarks with animation
  - [ ] Save indicator with feedback

- [ ] **Day 3: BMC Polish**
  - [ ] Priority indicators (glow on critical sections)
  - [ ] Field examples/placeholders
  - [ ] Evidence attachment UI
  - [ ] AI suggestions modal
  - [ ] Keyboard navigation

- [ ] **Day 4: Version History Sidebar**
  - [ ] Snapshot list redesign
  - [ ] Visual diff viewer
  - [ ] Restore confirmation
  - [ ] Empty state with CTA

- [ ] **Day 5: Testing & Iteration**
  - [ ] User test with 5 Buffalo entrepreneurs
  - [ ] Fix critical issues
  - [ ] Performance optimization
  - [ ] Accessibility audit

### Phase 3: Interaction Polish (Week 3)

**Goal:** Make every interaction feel alive

- [ ] **Day 1: Page Transitions**
  - [ ] Implement AnimatePresence wrapper
  - [ ] Add fade transitions between routes
  - [ ] Loading bar at top of page
  - [ ] Skeleton loaders for async content

- [ ] **Day 2: Button & Card Interactions**
  - [ ] Scale animations on hover/click
  - [ ] Shadow transitions
  - [ ] Loading states with spinners
  - [ ] Success states with checkmarks

- [ ] **Day 3: Form Interactions**
  - [ ] Real-time validation feedback
  - [ ] Focus ring animations
  - [ ] Error shake animation
  - [ ] Success celebration (confetti on first publish)

- [ ] **Day 4: Toast Notifications**
  - [ ] Toast component with variants
  - [ ] Enter/exit animations
  - [ ] Stacking behavior
  - [ ] Action buttons in toasts

- [ ] **Day 5: Micro-interactions Sweep**
  - [ ] Progress ring animations
  - [ ] Badge pulse on new notifications
  - [ ] Dropdown slide animations
  - [ ] Hover tooltips with delay

### Phase 4: Empty States & Content (Week 4)

**Goal:** Make empty states inspiring

- [ ] **Day 1: Empty State System**
  - [ ] EmptyState component with variants
  - [ ] Illustrations for each type
  - [ ] Redesign all empty states site-wide
  - [ ] Add CTAs to every empty state

- [ ] **Day 2: Seed Example Projects**
  - [ ] Write 20 realistic project descriptions
  - [ ] Create Buffalo-affiliated examples
  - [ ] Add varied stages (Idea → Launched)
  - [ ] Upload to Firestore with "Example" tag

- [ ] **Day 3: Pre-filled Templates**
  - [ ] Create 5 BMC templates (SaaS, E-commerce, etc.)
  - [ ] "Start from template" flow
  - [ ] Template preview modal
  - [ ] Editable examples in canvas

- [ ] **Day 4: Onboarding Flow**
  - [ ] Welcome modal on first visit
  - [ ] Checklist sidebar (3 steps to publish)
  - [ ] Inline hints in canvas
  - [ ] Success celebration on completion

- [ ] **Day 5: Content Polish**
  - [ ] Homepage social proof metrics
  - [ ] Testimonials collection
  - [ ] About page expansion
  - [ ] Resources page featured section

### Phase 5: Mobile Optimization (Week 5)

**Goal:** Mobile experience that rivals native

- [ ] **Day 1: Mobile Navigation**
  - [ ] Bottom nav for workspace
  - [ ] Swipeable tabs
  - [ ] Drawer for filters
  - [ ] Touch gesture support

- [ ] **Day 2: Mobile BMC**
  - [ ] Single column layout
  - [ ] Priority sections first
  - [ ] Collapsible groups
  - [ ] Bottom sheet for actions

- [ ] **Day 3: Mobile Forms**
  - [ ] Larger touch targets
  - [ ] Native input types
  - [ ] Better keyboard handling
  - [ ] Pull-to-refresh

- [ ] **Day 4: Mobile Polish**
  - [ ] Test on real devices
  - [ ] Fix layout bugs
  - [ ] Optimize images
  - [ ] Performance audit

- [ ] **Day 5: PWA Features**
  - [ ] Service worker setup
  - [ ] Offline support
  - [ ] Add to home screen
  - [ ] Push notifications (optional)

### Phase 6: Final Polish (Week 6)

**Goal:** Ship-ready quality

- [ ] **Day 1: Design System Audit**
  - [ ] Verify all components use tokens
  - [ ] Check consistency across pages
  - [ ] Fix spacing inconsistencies
  - [ ] Remove unused CSS

- [ ] **Day 2: Accessibility**
  - [ ] Keyboard navigation audit
  - [ ] Screen reader testing
  - [ ] Color contrast verification
  - [ ] ARIA labels on interactive elements

- [ ] **Day 3: Performance**
  - [ ] Lighthouse audit (aim for 90+)
  - [ ] Image optimization
  - [ ] Code splitting
  - [ ] Bundle size analysis

- [ ] **Day 4: User Testing**
  - [ ] Test with 10 Buffalo entrepreneurs
  - [ ] Document feedback
  - [ ] Prioritize critical fixes
  - [ ] Iterate on UX

- [ ] **Day 5: Launch Prep**
  - [ ] Final QA pass
  - [ ] Production environment check
  - [ ] Analytics setup
  - [ ] Error monitoring (Sentry)

---

## 📊 SUCCESS METRICS

### Design System Adoption

- [ ] 100% of components use design tokens
- [ ] 0 hardcoded colors/spacing in production
- [ ] All buttons have consistent hover states
- [ ] All inputs have consistent focus rings

### User Experience

- [ ] Time to first project published: < 5 minutes (target: 2 minutes)
- [ ] Bounce rate on homepage: < 40% (currently ~70%)
- [ ] BMC completion rate: > 50% (1 block → all blocks)
- [ ] Return user rate: > 30% within 7 days

### Technical Performance

- [ ] Lighthouse Performance: >= 90
- [ ] Lighthouse Accessibility: >= 95
- [ ] First Contentful Paint: < 1.5s
- [ ] Cumulative Layout Shift: < 0.1

### Mobile Experience

- [ ] 60fps scrolling on mobile
- [ ] Touch targets >= 44x44px
- [ ] No horizontal scroll on any page
- [ ] Mobile bounce rate < 50%

---

## 🎓 DESIGN PRINCIPLES RECAP

1. **Speed is a Feature**
   - Every interaction feels instant
   - Optimistic UI everywhere
   - Loading states are beautiful, not blockers

2. **Progressive Disclosure**
   - Show 3 things first, reveal 9 later
   - Collapse by default, expand on demand
   - Guide users through complexity

3. **Celebrate Progress**
   - Empty states inspire action
   - Completion triggers delight
   - Every milestone is recognized

4. **Consistent but Flexible**
   - Design system provides rules
   - Components can be composed
   - Edge cases are handled gracefully

5. **Buffalo First**
   - Local identity in every detail
   - Community over competition
   - Build in public, together

---

## 🔥 CRITICAL SUCCESS FACTORS

### Must Have Before Launch:

1. ✅ BMC as 9-box grid (NOT accordion)
2. ✅ 20+ seeded example projects
3. ✅ Consistent button/input states across site
4. ✅ Page transitions (fade between routes)
5. ✅ Empty states that inspire, not depress
6. ✅ Mobile layout tested on real devices
7. ✅ Onboarding checklist for first-time users

### Can Ship Without (But Add Soon):

- Command palette (⌘K)
- Dark/Light mode toggle
- Social auth (Google/GitHub)
- Collaborative cursors
- Advanced keyboard shortcuts
- Custom illustrations for every page

---

## 📚 RESOURCES & REFERENCES

### Design Systems to Study:

- **Vercel Geist:** https://vercel.com/geist/introduction
- **Radix Themes:** https://www.radix-ui.com/themes/docs/overview/getting-started
- **Tailwind UI:** https://tailwindui.com/components
- **Stripe Design:** https://stripe.com/docs/elements
- **Linear Design:** https://linear.app (study the app itself)

### Motion Design:

- **Framer Motion:** https://www.framer.com/motion/
- **Material Motion:** https://m3.material.io/styles/motion/overview
- **Apple HIG:** https://developer.apple.com/design/human-interface-guidelines/motion

### Accessibility:

- **WCAG 2.1 AA:** https://www.w3.org/WAI/WCAG21/quickref/
- **A11y Project:** https://www.a11yproject.com/
- **WebAIM:** https://webaim.org/resources/

---

## 🎯 FINAL CHECKLIST

Before considering design system "complete":

- [ ] All design tokens defined and documented
- [ ] All atomic components built and tested
- [ ] All molecule components built and tested
- [ ] All organism components built and tested
- [ ] BMC redesigned as proper grid
- [ ] Page transitions implemented everywhere
- [ ] Empty states redesigned site-wide
- [ ] Mobile layouts tested on real devices
- [ ] Accessibility audit passed (WCAG 2.1 AA)
- [ ] Performance audit passed (Lighthouse 90+)
- [ ] User testing completed (10+ Buffalo entrepreneurs)
- [ ] Documentation written for all components
- [ ] Design review approved by team
- [ ] Launch readiness checklist completed

---

**This is your blueprint. Follow it, ship it, and Buffalo Projects will feel like magic.**

🦬🚀

# Animation & Motion Files - Complete Reference

## Core Motion System Files

### 1. Motion Configuration Files

#### `/src/config/motion.ts` (PRIMARY - 300 lines)

**Status:** Active, well-maintained
**Purpose:** Central motion token definitions
**Key Exports:**

- `MOTION` - Combined config object
- `DURATION` - 8 timing presets
- `EASING` - 6 easing functions
- `SPRING` - 4 spring physics configs
- `STAGGER` - 3 stagger delays
- `DISTANCE` - 5 translation distances
- `RECIPES` - 20+ animation recipes
- `prefersReducedMotion()` - Accessibility check
- `getTransition()` - Reduced motion helper
- `getVariants()` - Conditional variants

**Key Imports Used By:**

- `src/components/motion/*` (all motion components)
- `src/components/ui/button.tsx`
- `src/components/workspace/*` (partially)

**Recommendation:** PRIMARY CONFIG - Use this exclusively

---

#### `/src/lib/motion.ts` (LEGACY - 422 lines)

**Status:** Active but redundant
**Purpose:** Duplicate/supplementary motion config
**Key Exports:**

- `easings` - Easing functions
- `durations` - Duration scale
- `pageVariants` - Page transitions
- `staggerContainer/staggerItem` - Stagger helpers
- `cardVariants` - Card animations
- `buttonVariants` - Button animations
- `fadeIn/fadeInUp/fadeInDown` - Fade variants
- `scaleIn/popIn` - Scale animations
- `slideInLeft/slideInRight` - Slide variants
- `revealVariants` - Content reveal
- `modalVariants` - Modal animations
- `createTransition()` - Helper function
- `createStagger()` - Helper function

**Key Imports Used By:**

- `src/components/motion/FadeIn.tsx`
- `src/components/motion/ScaleIn.tsx`
- `src/components/motion/MotionProvider.tsx`

**Recommendation:** CONSOLIDATE with config/motion.ts

---

### 2. Motion Components

#### `/src/components/motion/index.ts` (Export Barrel - 29 lines)

**Status:** Active
**Exports:**

```typescript
// Core provider
export { MotionProvider };

// Page wrapper
export { AnimatedPage };

// Entry animations
export { FadeIn };
export { StaggerContainer, StaggerItem };
export { AnimatedCard };
export { ScaleIn };
export { SlideIn };

// Enhanced components
export { ProgressRing, ProgressRingMini };
export { MorphIcon, IconTransition, CheckmarkMorph };
export { PulseGlow, PulseBorder, PulseScale, PulseOpacity };
```

**Usage:**

```typescript
import { FadeIn, StaggerContainer } from "@/components/motion";
```

---

#### `/src/components/motion/MotionProvider.tsx` (47 lines)

**Status:** Active
**Purpose:** Global motion configuration with reduced motion support
**Key Features:**

- `<MotionConfig>` wrapper from Framer Motion
- Respects `(prefers-reduced-motion: reduce)`
- Sets global duration: 0.3s
- Sets global easing: `easings.easeOut`
- Listens for system preference changes

**Props:**

```typescript
interface MotionProviderProps {
  children: ReactNode;
}
```

**Usage:**

```typescript
<MotionProvider>
  <YourApp />
</MotionProvider>
```

**Integrated In:**

- `app/providers.tsx` (root level)

---

#### `/src/components/motion/FadeIn.tsx` (60 lines)

**Status:** Active
**Purpose:** Simple fade-in animation with optional vertical slide
**Key Features:**

- Viewport detection (triggers when scrolled into view)
- Customizable direction: "up" | "down" | "none"
- Configurable delay and duration

**Props:**

```typescript
interface FadeInProps extends HTMLMotionProps<"div"> {
  direction?: "up" | "down" | "none";
  delay?: number;
  duration?: number;
}
```

**Usage:**

```typescript
<FadeIn direction="up" delay={0.2}>
  <h1>Animated heading</h1>
</FadeIn>
```

**Used In:**

- `app/(public)/home/HomeScreen.tsx`
- `app/(public)/projects/PublicProjectsScreen.tsx`

---

#### `/src/components/motion/SlideIn.tsx` (65 lines)

**Status:** Active
**Purpose:** Directional slide animations with spring/ease options
**Key Features:**

- 4 directions: "up" | "down" | "left" | "right"
- Configurable distance (default: `MOTION.distance.lg`)
- Spring or ease transition modes
- Uses `MOTION.getTransition()` for reduced motion

**Props:**

```typescript
interface SlideInProps extends HTMLMotionProps<"div"> {
  direction?: "up" | "down" | "left" | "right";
  distance?: number;
  delay?: number;
  duration?: number;
  spring?: boolean;
  children: ReactNode;
}
```

**Usage:**

```typescript
<SlideIn direction="left" distance={32} spring={true}>
  <Sidebar />
</SlideIn>
```

---

#### `/src/components/motion/ScaleIn.tsx` (56 lines)

**Status:** Active
**Purpose:** Scale-based entry animations with smooth or pop variants
**Key Features:**

- Types: "smooth" (ease-out) | "pop" (spring bouncy)
- Viewport detection
- Configurable delay

**Props:**

```typescript
interface ScaleInProps extends HTMLMotionProps<"div"> {
  type?: "smooth" | "pop";
  delay?: number;
  children: ReactNode;
}
```

**Usage:**

```typescript
<ScaleIn type="pop">
  <Modal>Your content</Modal>
</ScaleIn>
```

---

#### `/src/components/motion/AnimatedPage.tsx` (31 lines)

**Status:** Active
**Purpose:** Page-level entry/exit animations for route transitions
**Key Features:**

- Variants: initial, enter, exit
- Uses `pageVariants` from `@/lib/motion`

**Props:**

```typescript
interface AnimatedPageProps {
  children: ReactNode;
  className?: string;
}
```

**Usage:**

```typescript
<AnimatedPage>
  <YourPageContent />
</AnimatedPage>
```

---

#### `/src/components/motion/StaggerContainer.tsx` (60 lines)

**Status:** Active
**Purpose:** Container for sequential child animations (stagger effect)
**Key Features:**

- Configurable stagger delay between children
- Viewport detection
- Works with `StaggerItem` children

**Components:**

1. **StaggerContainer** - Parent wrapper
2. **StaggerItem** - Child with auto-animation

**Props:**

```typescript
interface StaggerContainerProps extends HTMLMotionProps<"div"> {
  staggerDelay?: number; // Default: 0.05
  delayChildren?: number; // Default: 0.1
}

interface StaggerItemProps extends HTMLMotionProps<"div"> {
  children?: ReactNode;
}
```

**Usage:**

```typescript
<StaggerContainer staggerDelay={0.08}>
  {items.map(item => (
    <StaggerItem key={item.id}>
      <ItemCard item={item} />
    </StaggerItem>
  ))}
</StaggerContainer>
```

**Used In:**

- `app/(public)/home/HomeScreen.tsx` - Stats section
- `app/(public)/projects/PublicProjectsScreen.tsx` - Project list

---

#### `/src/components/motion/AnimatedCard.tsx` (39 lines)

**Status:** Active
**Purpose:** Card with hover and tap animations
**Key Features:**

- Lift effect on hover (scale + shadow)
- Scale-down on tap
- Disable hover/tap effects separately

**Props:**

```typescript
interface AnimatedCardProps extends HTMLMotionProps<"div"> {
  enableHover?: boolean; // Default: true
  enableTap?: boolean; // Default: true
  children: ReactNode;
}
```

**Usage:**

```typescript
<AnimatedCard enableHover enableTap>
  <Card>Interactive content</Card>
</AnimatedCard>
```

---

#### `/src/components/motion/PulseGlow.tsx` (184 lines)

**Status:** Active
**Purpose:** 4 emphasis animations (pulsing effects)
**Components:**

##### PulseGlow

- Pulsing colored glow around element
- Colors: "blue" | "green" | "yellow" | "red" | "purple"
- Infinite repeating animation

**Props:**

```typescript
interface PulseGlowProps {
  children: ReactNode;
  color?: "blue" | "green" | "yellow" | "red" | "purple";
  intensity?: number; // 0-1, default: 0.3
  duration?: number; // ms, default: 2000
  enabled?: boolean; // Default: true
  className?: string;
}
```

##### PulseBorder

- Pulsing opacity on border
- Better for dark backgrounds than glow

##### PulseScale

- Subtle scale pulsing (breathing effect)
- For badges, notification dots

##### PulseOpacity

- Breathing opacity animation
- For loading states

**Usage:**

```typescript
<PulseGlow color="blue" intensity={0.5}>
  <ImportantButton />
</PulseGlow>

<PulseScale scale={[1, 1.15]}>
  <NotificationDot />
</PulseScale>
```

---

#### `/src/components/motion/MorphIcon.tsx` (166 lines)

**Status:** Active
**Purpose:** 3 icon transition animations
**Components:**

##### MorphIcon

- Smooth icon morph animation
- For state changes (empty → loading → complete)
- Uses `AnimatePresence`

**Props:**

```typescript
interface MorphIconProps {
  icon: ReactNode;
  isVisible: boolean;
  className?: string;
}
```

##### IconTransition

- Crossfade between two icons
- Simple A/B icon switches

**Props:**

```typescript
interface IconTransitionProps {
  iconA: ReactNode;
  iconB: ReactNode;
  showA: boolean;
  className?: string;
}
```

##### CheckmarkMorph

- Circle animates to checkmark on success
- Circle fades out, checkmark animates in
- Filled background scales in

**Props:**

```typescript
interface CheckmarkMorphProps {
  isChecked: boolean;
  size?: number; // Default: 24
  className?: string;
}
```

**Usage:**

```typescript
<MorphIcon icon={<Spinner />} isVisible={isLoading} />

<IconTransition iconA={<Eye />} iconB={<EyeOff />} showA={isVisible} />

<CheckmarkMorph isChecked={isSaved} size={32} />
```

---

#### `/src/components/motion/ProgressRing.tsx` (177 lines)

**Status:** Active
**Purpose:** Animated circular progress indicator with smart coloring
**Key Features:**

- SVG-based circular progress
- Animated stroke-dashoffset
- Color-coded: red (<30%), yellow (<70%), green (70%+)
- Optional label and percentage display
- Mini version for inline use

**Components:**

1. **ProgressRing** - Full featured version
2. **ProgressRingMini** - Inline version (no label)

**Props:**

```typescript
interface ProgressRingProps {
  value: number; // 0-100
  size?: number; // Default: 120
  strokeWidth?: number; // Default: 8
  showLabel?: boolean; // Default: true
  showPercentage?: boolean; // Default: true
  animated?: boolean; // Default: true
  className?: string;
  ringClassName?: string;
  labelClassName?: string;
  label?: string; // Optional custom label
}
```

**Usage:**

```typescript
<ProgressRing value={65} size={120} label="Completion" />

<ProgressRingMini value={45} size={24} />
```

---

### 3. Global Styles & Configuration

#### `/src/styles/globals.css` (518 lines)

**Status:** Active, comprehensive
**Animation Sections:**

**CSS Keyframes:**

```css
@keyframes animate-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes scale-in {
  from {
    opacity: 0;
    transform: scale(0.95);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
```

**Animation Classes:**

```css
.animate-in      /* 0.4s fade + slide-up */
.animate-scale-in /* 0.2s scale-in */
```

**Reduced Motion Support:**

```css
@media (prefers-reduced-motion: reduce) {
  * {
    animation-duration: 0.01ms !important;
  }
}
```

---

#### `/tailwind.config.ts` (119 lines)

**Status:** Active
**Animation Extensions:**

**Keyframes:**

```typescript
keyframes: {
  'accordion-down': { from: { height: '0' }, to: { height: 'var(--radix-accordion-content-height)' } },
  'accordion-up': { from: { height: 'var(--radix-accordion-content-height)' }, to: { height: '0' } },
}
```

**Animations:**

```typescript
animation: {
  'accordion-down': 'accordion-down 0.2s ease-out',
  'accordion-up': 'accordion-up 0.2s ease-out',
}
```

**Plugin:**

```typescript
plugins: [animate]; // tailwindcss-animate
```

---

### 4. Integration Points

#### `/app/providers.tsx` (34 lines)

**Status:** Active
**Purpose:** Root provider wrapper for entire app
**Includes:**

```typescript
<AccessibilityProvider>
  <MotionProvider>  // ← Motion system root
    <ConsentBanner />
    {children}
    <Toaster />
  </MotionProvider>
</AccessibilityProvider>
```

---

#### `/src/components/ui/button.tsx` (Example integration)

**Status:** Active
**Purpose:** Demonstrate motion integration in UI components
**Code:**

```typescript
const motionProps = animated
  ? {
      whileHover: { scale: 1.03 },
      whileTap: { scale: 0.97 },
      transition: {
        type: "spring",
        stiffness: 400,
        damping: 25,
      },
    }
  : {};
```

---

### 5. Usage in Features

#### `/app/(public)/home/HomeScreen.tsx` (120+ lines)

**Animations Used:**

- `<FadeIn>` for hero section
- `<StaggerContainer>` with `<StaggerItem>` for stats cards
- Stats card animations with data loading

**Pattern:**

```typescript
<StaggerContainer>
  <StaggerItem>
    <StatCard ... />
  </StaggerItem>
  {/* more items */}
</StaggerContainer>
```

---

#### `/app/(public)/projects/PublicProjectsScreen.tsx` (80+ lines)

**Animations Used:**

- `<FadeIn>` for project cards
- `<StaggerContainer>` for search results
- Filter state animations

---

#### `/app/(studio)/local/LocalWorkspaceScreen.tsx`

**Imports:** Motion components (not yet fully utilized)

---

#### `/src/components/workspace/WorkspaceSidebar.tsx`

**Imports:** Motion components

---

#### `/src/components/workspace/BusinessModelCanvasGrid.tsx`

**Uses:** Progress indicators, field animations

---

### 6. Package Dependencies

#### `package.json` (154 lines)

**Animation Dependencies:**

```json
{
  "dependencies": {
    "framer-motion": "^12.23.12", // Main animation library
    "tailwindcss": "^3.4.17", // CSS framework
    "sonner": "^2.0.7", // Toast notifications
    "lucide-react": "^0.544.0" // Icons (used with MorphIcon)
  },
  "devDependencies": {
    "tailwindcss-animate": "^1.0.7", // Tailwind animation utilities
    "@radix-ui/*": "various" // UI primitives
  }
}
```

---

## File Statistics

### Motion System Size

```
Core Components:      ~800 lines (motion components)
Configuration:        ~720 lines (2 config files)
Global Styles:        ~518 lines (globals.css)
Integration Points:   ~250 lines (button.tsx, providers.tsx, etc)
Total Motion Code:    ~2,200 lines
```

### Component Breakdown

```
MotionProvider:        47 lines  (infrastructure)
FadeIn:                60 lines  (entry)
SlideIn:               65 lines  (entry)
ScaleIn:               56 lines  (entry)
AnimatedPage:          31 lines  (page wrapper)
StaggerContainer:      60 lines  (sequential)
AnimatedCard:          39 lines  (interaction)
PulseGlow (4x):        184 lines (emphasis, 4 variants)
MorphIcon (3x):        166 lines (state, 3 variants)
ProgressRing (2x):     177 lines (progress, 2 variants)
Index barrel:          29 lines  (exports)
Total Components:      914 lines
```

---

## Import Patterns

### Most Common

```typescript
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/motion";
import { MOTION } from "@/config/motion";
```

### By Feature

```typescript
// Entry animations
import { FadeIn, SlideIn, ScaleIn } from "@/components/motion";

// Sequential animations
import { StaggerContainer, StaggerItem } from "@/components/motion";

// Emphasis animations
import {
  PulseGlow,
  PulseBorder,
  PulseScale,
  PulseOpacity,
} from "@/components/motion";

// State transitions
import { MorphIcon, IconTransition, CheckmarkMorph } from "@/components/motion";

// Progress
import { ProgressRing, ProgressRingMini } from "@/components/motion";

// Configuration
import { MOTION } from "@/config/motion";
```

---

## Recommendations for File Organization

### Current State

- Slightly redundant config files
- Good component separation
- Clear naming conventions

### Suggested Changes

1. **Merge configs:** Consolidate `/src/lib/motion.ts` into `/src/config/motion.ts`
2. **Create styleguide:** Add `/docs/ANIMATION_GUIDE.md`
3. **Add tests:** Create `/src/components/motion/__tests__/` directory
4. **Create hook:** Add `/src/hooks/useMotion.ts` for common patterns

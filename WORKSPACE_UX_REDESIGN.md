# Buffalo Projects - Workspace UX Redesign & Motion System
**Date**: November 4, 2025
**Focus**: Transform workspace into an intuitive, platform-grade experience with comprehensive motion system

---

## Executive Summary

The current workspace is functional but lacks the polish and intuitive flow of platform-grade experiences. Users need clearer onboarding, better visual hierarchy, and smooth micro-interactions that guide them through the business model canvas workflow.

**Goal**: Transform workspace from "tool with tabs" to "guided experience with momentum."

---

## Current State Analysis

### ✅ What's Working
- **Progressive disclosure** with priority-based field grouping (critical/high/medium)
- **Autosave** with 10-second debounce
- **Tab-based organization** (Canvas, Journal, Documents, History, Pivots)
- **Completion tracking** shows progress
- **Design system** with consistent spacing, typography, radius

### ❌ What Needs Improvement

#### 1. **Workspace Entry is Confusing**
- No onboarding or "first run" experience
- Users see empty canvas with no guidance
- "What do I do first?" moment creates drop-off

#### 2. **Visual Hierarchy is Flat**
- All fields look equally important
- No visual distinction between completed/incomplete
- Save states are subtle text, not visual feedback

#### 3. **Motion is Inconsistent**
- Some components use framer-motion, others don't
- No unified motion language
- Transitions feel abrupt, not intentional

#### 4. **Tab Navigation Lacks Context**
- Current tab not visually prominent
- No indication of content in other tabs
- No breadcrumb or "you are here" signal

#### 5. **Canvas Feels Like a Form**
- Static fields in vertical list
- No sense of building something
- Missing the "canvas" feeling of visual workspace tools

---

## Design Principles

### 1. **Progressive Disclosure**
Show users what they need, when they need it. Don't overwhelm with all 9 fields upfront.

### 2. **Visual Momentum**
Every interaction should feel like progress. Use motion to reinforce forward movement.

### 3. **Immediate Feedback**
All actions (save, complete, edit) need instant visual confirmation.

### 4. **Guided, Not Gated**
Suggest next steps but don't force a linear path. Users can explore freely.

### 5. **Platform-Grade Polish**
Smooth animations, consistent interactions, delightful micro-moments.

---

## Workspace UX Improvements

### 🎯 Priority 1: First-Run Onboarding

**Problem**: New users see empty fields with no context.

**Solution**: Contextual onboarding overlay

```tsx
// OnboardingOverlay.tsx
<AnimatedOverlay>
  <MotionPanel>
    <Heading>Let's build your business model</Heading>
    <Text>Answer 3 critical questions first. You can always come back and refine.</Text>

    <StepIndicator current={1} total={3} />

    <Card highlight="valuePropositions">
      <QuestionPrompt>
        What problem are you solving?
      </QuestionPrompt>
      <Examples collapsed />
    </Card>

    <CTAGroup>
      <Button variant="ghost">Skip intro</Button>
      <Button>Let's start</Button>
    </CTAGroup>
  </MotionPanel>
</AnimatedOverlay>
```

**Behavior**:
1. Show overlay only on first workspace visit
2. Focus on 3 critical fields (Value Prop, Customer, Revenue)
3. One field at a time with large, centered UI
4. "Skip intro" always available
5. Completion triggers celebration micro-animation
6. Store preference in localStorage (`onboarding_completed`)

**Motion**:
- Overlay fades in with blur backdrop
- Question slides in from right
- Skip/Continue buttons scale on hover
- Completion shows confetti burst (canvas-confetti)

---

### 🎯 Priority 2: Visual Field States

**Problem**: All fields look the same regardless of completion.

**Solution**: Dynamic visual states

```tsx
// Field state system
interface FieldState {
  status: 'empty' | 'draft' | 'complete'
  focusRing: 'default' | 'active' | 'complete'
  icon: ReactNode
  accentColor: string
}

const FIELD_STATES: Record<FieldStatus, FieldState> = {
  empty: {
    status: 'empty',
    focusRing: 'border-white/10',
    icon: <Circle className="opacity-30" />,
    accentColor: 'text-gray-500'
  },
  draft: {
    status: 'draft',
    focusRing: 'border-blue-500/50',
    icon: <CircleDashed className="text-blue-400" />,
    accentColor: 'text-blue-400'
  },
  complete: {
    status: 'complete',
    focusRing: 'border-green-500/30 bg-green-500/5',
    icon: <CheckCircle2 className="text-green-400" />,
    accentColor: 'text-green-400'
  }
}
```

**Visual Design**:
```
EMPTY STATE:
┌─────────────────────────────────────────┐
│ ○ Value Propositions          [Helper] │  ← Gray circle, muted text
│ ─────────────────────────────────────── │
│                                         │
│  What problem are you solving?          │  ← Placeholder text
│                                         │
└─────────────────────────────────────────┘

DRAFT STATE:
┌─────────────────────────────────────────┐
│ ◐ Value Propositions          [Helper] │  ← Blue dashed circle
│ ─────────────────────────────────────── │
│ Save small businesses 10+ hours...      │  ← User content
│ [✨ AI Suggest] [📝 See Examples]       │  ← Context actions
└─────────────────────────────────────────┘

COMPLETE STATE:
┌─────────────────────────────────────────┐
│ ✓ Value Propositions          [Helper] │  ← Green checkmark
│ ─────────────────────────────────────── │
│ Save small businesses 10+ hours per     │  ← User content
│ week on permit applications             │
│                                         │
│ [Edit] [Add Evidence]                   │  ← Complete actions
└─────────────────────────────────────────┘
```

**Motion**:
- Icon transitions: Circle → CircleDashed → CheckCircle (morph animation)
- Border color: Smooth 300ms transition
- Checkmark: Scale from 0.8 → 1.2 → 1.0 (bounce)
- Background glow pulses subtly on complete

---

### 🎯 Priority 3: Contextual Save Feedback

**Problem**: "Saved" text in corner is easy to miss.

**Solution**: Inline save indicators

```tsx
// Current: Top-right corner text
<div className="text-sm text-muted">
  {saveStatus === 'saved' ? 'Saved' : 'Saving...'}
</div>

// NEW: Floating toast with icon
<AnimatedToast position="bottom-center">
  <CheckCircle className="text-green-400" />
  <span>Saved to cloud</span>
  <TimeAgo>{lastSaved}</TimeAgo>
</AnimatedToast>

// NEW: Per-field save indicator
<FieldContainer>
  <TextArea onChange={debouncedSave} />
  {fieldSaveStatus === 'saving' && (
    <FloatingBadge>
      <Loader2 className="animate-spin" />
      Saving...
    </FloatingBadge>
  )}
  {fieldSaveStatus === 'saved' && (
    <FloatingBadge variant="success">
      <Check /> Saved {relativeTime}
    </FloatingBadge>
  )}
</FieldContainer>
```

**Behavior**:
- Per-field save status (know exactly what saved)
- Toast appears bottom-center for 2 seconds
- Conflicts show inline warning
- Offline mode shows banner: "Working offline - will sync when online"

---

### 🎯 Priority 4: Smart Tab Navigation

**Problem**: Tabs feel like arbitrary sections, not workflow steps.

**Solution**: Context-aware tab system

```tsx
// Enhanced WorkspaceTabs
<TabNav>
  <Tab
    id="canvas"
    active={current === 'canvas'}
    completion={75}
    badge={hasUnsavedChanges ? 'unsaved' : undefined}
  >
    <Icon><Grid /></Icon>
    <Label>Canvas</Label>
    <Progress value={75} />
  </Tab>

  <Tab
    id="journal"
    disabled={!hasCompletedOnboarding}
    hint="Complete canvas first"
  >
    <Icon><FileText /></Icon>
    <Label>Journal</Label>
    {entryCount > 0 && <Count>{entryCount}</Count>}
  </Tab>

  <Tab id="pivots">
    <Icon><TrendingUp /></Icon>
    <Label>Pivots</Label>
    {pivotCount > 0 && (
      <Badge variant="new">
        {pivotCount} detected
      </Badge>
    )}
  </Tab>
</TabNav>
```

**Visual Enhancements**:
- Active tab: Bold text, colored underline (3px), subtle glow
- Inactive tabs: Muted text, 1px border
- Disabled tabs: Grayed out with tooltip explaining why
- Completion rings: Small circular progress on Canvas tab
- Badges: Notification dots for new content
- Hover: Gentle lift (translateY: -2px) + shadow

**Motion**:
- Active indicator slides between tabs (not instant jump)
- Tab switch: Crossfade content (200ms)
- Completion ring: Smooth arc animation as fields complete
- Badge entrance: Scale + bounce

---

### 🎯 Priority 5: Canvas Visual Redesign

**Problem**: Feels like a vertical form, not a canvas.

**Solution**: Card-based layout with visual grouping

```tsx
// NEW: Card-based canvas layout
<CanvasContainer>
  <ProgressHeader>
    <CompletionRing value={completion} />
    <Heading>{completion}% Complete</Heading>
    <NextStep>Complete "Customer Segments" next</NextStep>
  </ProgressHeader>

  <CardGrid>
    {/* CRITICAL SECTION - Always visible, 2-column on desktop */}
    <SectionCard priority="critical" expanded>
      <SectionHeader>
        <Badge>Critical</Badge>
        <Title>Core Value</Title>
        <CompletionBadge>2/3</CompletionBadge>
      </SectionHeader>

      <CardRow>
        <FieldCard
          id="valuePropositions"
          state={getFieldState('valuePropositions')}
        />
        <FieldCard
          id="customerSegments"
          state={getFieldState('customerSegments')}
        />
      </CardRow>

      <FieldCard
        id="revenueStreams"
        state={getFieldState('revenueStreams')}
        fullWidth
      />
    </SectionCard>

    {/* HIGH SECTION - Collapsible, shows completion */}
    <SectionCard priority="high" collapsed={!expanded.high}>
      <SectionHeader onClick={() => toggleSection('high')}>
        <Badge variant="secondary">High Priority</Badge>
        <Title>Go-to-Market</Title>
        <CompletionRing mini value={highCompletion} />
        <ChevronDown />
      </SectionHeader>

      {expanded.high && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
        >
          <CardRow>
            {/* High priority fields */}
          </CardRow>
        </motion.div>
      )}
    </SectionCard>

    {/* MEDIUM SECTION - Hidden until critical/high complete */}
    {criticalComplete && (
      <SectionCard priority="medium">
        {/* Medium priority fields */}
      </SectionCard>
    )}
  </CardGrid>

  <QuickActions>
    <Button variant="outline" icon={<Sparkles />}>
      AI Suggestions
    </Button>
    <Button variant="outline" icon={<Eye />}>
      Preview Public Page
    </Button>
    <Button icon={<Save />}>
      Create Snapshot
    </Button>
  </QuickActions>
</CanvasContainer>
```

**Layout Specs**:
```
DESKTOP (>1024px):
┌──────────────────────────────────────┐
│  [====75%====] 75% Complete          │  ← Progress header
│  Complete "Customer Segments" next   │
├──────────────────────────────────────┤
│ ┌─ CRITICAL ────────────────── 2/3 ┐│
│ │ ┌─────────┐  ┌─────────┐        ││  ← 2-column for critical
│ │ │  Value  │  │Customer │        ││
│ │ │  Props  │  │Segments │        ││
│ │ └─────────┘  └─────────┘        ││
│ │ ┌─────────────────────────────┐ ││  ← Full-width for revenue
│ │ │     Revenue Streams         │ ││
│ │ └─────────────────────────────┘ ││
│ └──────────────────────────────────┘│
│ ┌─ HIGH PRIORITY ─────────── 1/3 ▼││  ← Collapsible
│ └──────────────────────────────────┘│
└──────────────────────────────────────┘

MOBILE (<768px):
┌──────────────┐
│ [===75%===]  │  ← Compact progress
├──────────────┤
│ ┌─ CRITICAL ┐│  ← Single column
│ │ Value Prop││
│ │ ...       ││
│ └───────────┘│
└──────────────┘
```

**Motion**:
- Section expand/collapse: Height animation + opacity fade
- Card hover: Lift 4px + subtle shadow
- Completion ring: Animated arc from 0 → current %
- "Next step" badge: Subtle pulse animation
- Quick actions: Slide up from bottom on scroll

---

## Comprehensive Motion System

### Philosophy

**Motion should**:
- Provide feedback (you did something)
- Show relationships (this causes that)
- Guide attention (look here next)
- Create delight (not just function)

**Motion should NOT**:
- Delay critical actions (< 300ms total)
- Distract from content
- Trigger motion sickness (respect `prefers-reduced-motion`)

---

### Motion Tokens

```tsx
// src/config/motion.ts

export const MOTION = {
  // Duration (in milliseconds)
  duration: {
    instant: 0,
    fast: 150,
    base: 250,
    slow: 350,
    slower: 500,
    slowest: 700,
  },

  // Easing functions
  easing: {
    // Standard web easings
    linear: [0, 0, 1, 1],
    easeIn: [0.4, 0, 1, 1],
    easeOut: [0, 0, 0.2, 1],
    easeInOut: [0.4, 0, 0.2, 1],

    // Custom easings
    spring: [0.34, 1.56, 0.64, 1],        // Bouncy spring
    anticipate: [0.68, -0.55, 0.265, 1.55], // Pull back before forward
    smooth: [0.45, 0, 0.55, 1],            // Smooth acceleration

    // iOS-style
    ios: [0.4, 0, 0.2, 1],
  },

  // Spring physics
  spring: {
    gentle: {
      type: 'spring',
      stiffness: 120,
      damping: 14,
      mass: 0.5,
    },
    bouncy: {
      type: 'spring',
      stiffness: 300,
      damping: 20,
      mass: 0.8,
    },
    snappy: {
      type: 'spring',
      stiffness: 400,
      damping: 30,
      mass: 1,
    },
  },

  // Stagger delays for lists
  stagger: {
    fast: 0.05,    // 50ms between items
    base: 0.1,     // 100ms between items
    slow: 0.15,    // 150ms between items
  },
} as const;
```

---

### Core Motion Components

#### 1. **FadeIn** (Already exists, enhance)

```tsx
// src/components/motion/FadeIn.tsx
<FadeIn
  delay={0}
  duration={MOTION.duration.base}
  easing={MOTION.easing.easeOut}
>
  {children}
</FadeIn>
```

**Use cases**:
- Page transitions
- Modal/dialog entrance
- Content loading states

---

#### 2. **SlideIn** (Create new)

```tsx
// src/components/motion/SlideIn.tsx
export function SlideIn({
  direction = 'up',  // 'up' | 'down' | 'left' | 'right'
  distance = 24,      // pixels
  delay = 0,
  children,
}: SlideInProps) {
  const directions = {
    up: { y: distance },
    down: { y: -distance },
    left: { x: distance },
    right: { x: -distance },
  };

  return (
    <motion.div
      initial={{ ...directions[direction], opacity: 0 }}
      animate={{ x: 0, y: 0, opacity: 1 }}
      transition={{
        duration: MOTION.duration.base / 1000,
        delay,
        ease: MOTION.easing.easeOut,
      }}
    >
      {children}
    </motion.div>
  );
}
```

**Use cases**:
- Tab content changes
- Dropdown menus
- Notification toasts
- Sidebar panels

---

#### 3. **ScaleIn** (Enhance existing)

```tsx
// src/components/motion/ScaleIn.tsx
export function ScaleIn({
  from = 0.95,
  delay = 0,
  spring = false,
  children,
}: ScaleInProps) {
  return (
    <motion.div
      initial={{ scale: from, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0.95, opacity: 0 }}
      transition={
        spring
          ? MOTION.spring.gentle
          : {
              duration: MOTION.duration.base / 1000,
              delay,
              ease: MOTION.easing.smooth,
            }
      }
    >
      {children}
    </motion.div>
  );
}
```

**Use cases**:
- Button press feedback
- Card interactions
- Completion checkmarks
- Modal/popover entrance

---

#### 4. **StaggerChildren** (Create new)

```tsx
// src/components/motion/StaggerChildren.tsx
export function StaggerChildren({
  stagger = MOTION.stagger.base,
  initial = { opacity: 0, y: 20 },
  animate = { opacity: 1, y: 0 },
  children,
}: StaggerChildrenProps) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        visible: {
          transition: {
            staggerChildren: stagger,
          },
        },
      }}
    >
      {React.Children.map(children, (child) => (
        <motion.div
          variants={{
            hidden: initial,
            visible: animate,
          }}
        >
          {child}
        </motion.div>
      ))}
    </motion.div>
  );
}
```

**Use cases**:
- List items appearing
- Form fields appearing
- Card grids loading
- Navigation menu items

---

#### 5. **MorphIcon** (Create new)

```tsx
// src/components/motion/MorphIcon.tsx
export function MorphIcon({
  from,
  to,
  isTransitioning,
}: MorphIconProps) {
  return (
    <AnimatePresence mode="wait">
      {isTransitioning ? (
        <motion.div
          key="from"
          initial={{ scale: 1, rotate: 0 }}
          exit={{ scale: 0, rotate: 90, opacity: 0 }}
          transition={{ duration: MOTION.duration.fast / 1000 }}
        >
          {from}
        </motion.div>
      ) : (
        <motion.div
          key="to"
          initial={{ scale: 0, rotate: -90, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ duration: MOTION.duration.fast / 1000 }}
        >
          {to}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
```

**Use cases**:
- Field state icons (Circle → CircleDashed → CheckCircle)
- Save/saved icon transitions
- Expand/collapse chevrons

---

#### 6. **ProgressRing** (Create new)

```tsx
// src/components/motion/ProgressRing.tsx
export function ProgressRing({
  value,       // 0-100
  size = 120,
  strokeWidth = 8,
  showLabel = true,
  animated = true,
}: ProgressRingProps) {
  const circumference = 2 * Math.PI * (size / 2 - strokeWidth);
  const offset = circumference - (value / 100) * circumference;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        {/* Background circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={size / 2 - strokeWidth}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-white/10"
        />

        {/* Progress circle */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={size / 2 - strokeWidth}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={animated ? offset : 0}
          strokeLinecap="round"
          className="text-blue-500"
          style={{ transform: 'rotate(-90deg)', transformOrigin: 'center' }}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1, ease: MOTION.easing.smooth }}
        />
      </svg>

      {showLabel && (
        <div className="absolute inset-0 flex items-center justify-center">
          <motion.span
            className="text-2xl font-bold"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.5 }}
          >
            {value}%
          </motion.span>
        </div>
      )}
    </div>
  );
}
```

**Use cases**:
- Workspace completion indicator
- Section completion badges
- Loading states
- Progress tracking

---

#### 7. **PulseGlow** (Create new)

```tsx
// src/components/motion/PulseGlow.tsx
export function PulseGlow({
  color = 'blue',
  intensity = 0.3,
  duration = 2000,
  children,
}: PulseGlowProps) {
  return (
    <motion.div
      className="relative"
      animate={{
        boxShadow: [
          `0 0 0 0 rgba(59, 130, 246, 0)`,
          `0 0 20px 5px rgba(59, 130, 246, ${intensity})`,
          `0 0 0 0 rgba(59, 130, 246, 0)`,
        ],
      }}
      transition={{
        duration: duration / 1000,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
    >
      {children}
    </motion.div>
  );
}
```

**Use cases**:
- "Next step" indicators
- Unsaved changes warning
- New content badges
- Call-to-action emphasis

---

#### 8. **ShakeError** (Create new)

```tsx
// src/components/motion/ShakeError.tsx
export function ShakeError({
  trigger,
  children,
}: ShakeErrorProps) {
  const controls = useAnimation();

  useEffect(() => {
    if (trigger) {
      controls.start({
        x: [0, -10, 10, -10, 10, 0],
        transition: { duration: 0.4 },
      });
    }
  }, [trigger, controls]);

  return (
    <motion.div animate={controls}>
      {children}
    </motion.div>
  );
}
```

**Use cases**:
- Form validation errors
- Invalid input feedback
- Delete confirmation
- Network errors

---

### Motion Recipes (Common Patterns)

```tsx
// src/config/motion-recipes.ts

export const RECIPES = {
  // Button press
  buttonPress: {
    whileTap: { scale: 0.95 },
    transition: { duration: 0.1 },
  },

  // Card hover
  cardHover: {
    whileHover: {
      y: -4,
      boxShadow: '0 12px 24px rgba(0, 0, 0, 0.15)',
    },
    transition: { duration: 0.2 },
  },

  // Tab switch
  tabSwitch: {
    initial: { opacity: 0, x: -20 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: 20 },
    transition: { duration: 0.2 },
  },

  // Modal entrance
  modalEntrance: {
    initial: { opacity: 0, scale: 0.95, y: 20 },
    animate: { opacity: 1, scale: 1, y: 0 },
    exit: { opacity: 0, scale: 0.95, y: 20 },
    transition: { duration: 0.25, ease: MOTION.easing.smooth },
  },

  // Dropdown menu
  dropdownMenu: {
    initial: { opacity: 0, y: -10, scale: 0.95 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, y: -10, scale: 0.95 },
    transition: { duration: 0.15 },
  },

  // Toast notification
  toastNotification: {
    initial: { opacity: 0, y: 50, scale: 0.3 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, scale: 0.5, transition: { duration: 0.2 } },
    transition: MOTION.spring.bouncy,
  },

  // Completion checkmark
  completionCheck: {
    initial: { scale: 0, rotate: -180 },
    animate: { scale: 1, rotate: 0 },
    transition: MOTION.spring.bouncy,
  },

  // Loading spinner
  loadingSpinner: {
    animate: { rotate: 360 },
    transition: {
      duration: 1,
      repeat: Infinity,
      ease: 'linear',
    },
  },
};
```

---

## Implementation Roadmap

### Phase 1: Foundation (Week 1)
- [ ] Create motion token system (`src/config/motion.ts`)
- [ ] Build core motion components (SlideIn, StaggerChildren, MorphIcon)
- [ ] Implement ProgressRing component
- [ ] Add motion recipes file

### Phase 2: Workspace Core (Week 2)
- [ ] Implement field state system (empty/draft/complete)
- [ ] Add per-field save indicators
- [ ] Create card-based canvas layout
- [ ] Implement section expand/collapse with animation

### Phase 3: Onboarding (Week 3)
- [ ] Build first-run onboarding overlay
- [ ] Create step-by-step field focus mode
- [ ] Add completion celebration animation
- [ ] Implement skip/resume onboarding logic

### Phase 4: Polish (Week 4)
- [ ] Enhanced tab navigation with progress rings
- [ ] Quick actions toolbar
- [ ] Hover states and micro-interactions
- [ ] Mobile responsive refinements
- [ ] Accessibility audit (reduced motion support)

### Phase 5: Advanced (Week 5)
- [ ] AI suggestion panel
- [ ] Real-time collaboration cursors
- [ ] Keyboard shortcuts overlay
- [ ] Advanced animations (confetti, particle effects)

---

## Success Metrics

### Quantitative
- **Onboarding completion**: 80% of users complete 3 critical fields
- **Canvas completion**: 60% reach 100% canvas completion
- **Time to first save**: < 3 minutes average
- **Tab engagement**: 40% of users visit 3+ tabs
- **Return rate**: 70% return within 7 days

### Qualitative
- Users describe workspace as "intuitive" and "polished"
- Reduced support tickets about "how to use workspace"
- Positive feedback on animations ("feels professional")
- Users mention "guided" experience

---

## ★ Insight ─────────────────────────────────────

**Key Principles of Platform-Grade UX**:

1. **Feedback Loops**: Every action gets immediate visual confirmation
2. **Progressive Disclosure**: Show complexity gradually, not all at once
3. **Purposeful Motion**: Animations guide attention and show relationships
4. **State Clarity**: Users always know where they are and what's next
5. **Delight in Details**: Micro-interactions create emotional connection

**The Difference**: Tools show features. Platforms guide experiences.

─────────────────────────────────────────────────

## Technical Notes

### Performance Considerations
- Use `will-change` sparingly (only during animation)
- Prefer `transform` and `opacity` (GPU-accelerated)
- Debounce autosave to 10 seconds
- Lazy load heavy animations (confetti, particles)
- Test on low-end devices (< 60fps threshold)

### Accessibility
- Respect `prefers-reduced-motion`
- All animations have instant fallback
- Keyboard navigation works identically
- Screen readers announce state changes
- Focus indicators remain visible during animations

### Browser Support
- Chrome/Edge: Full support
- Firefox: Full support
- Safari: Full support (test iOS carefully)
- IE11: Fallback to no animations

---

**Next**: Implement Phase 1 foundation and begin workspace core redesign.

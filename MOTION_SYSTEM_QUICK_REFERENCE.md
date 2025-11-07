# Motion & Animation System - Quick Reference

## Absolute File Paths

### Core Motion System

**Configuration Files:**

- `/Users/laneyfraass/Buffalo-Projects/src/config/motion.ts` - PRIMARY (RECOMMENDED)
- `/Users/laneyfraass/Buffalo-Projects/src/lib/motion.ts` - LEGACY (CONSOLIDATE)

**Motion Components:**

- `/Users/laneyfraass/Buffalo-Projects/src/components/motion/index.ts` - Export barrel
- `/Users/laneyfraass/Buffalo-Projects/src/components/motion/MotionProvider.tsx` - Global provider
- `/Users/laneyfraass/Buffalo-Projects/src/components/motion/FadeIn.tsx`
- `/Users/laneyfraass/Buffalo-Projects/src/components/motion/SlideIn.tsx`
- `/Users/laneyfraass/Buffalo-Projects/src/components/motion/ScaleIn.tsx`
- `/Users/laneyfraass/Buffalo-Projects/src/components/motion/AnimatedPage.tsx`
- `/Users/laneyfraass/Buffalo-Projects/src/components/motion/StaggerContainer.tsx`
- `/Users/laneyfraass/Buffalo-Projects/src/components/motion/AnimatedCard.tsx`
- `/Users/laneyfraass/Buffalo-Projects/src/components/motion/PulseGlow.tsx`
- `/Users/laneyfraass/Buffalo-Projects/src/components/motion/MorphIcon.tsx`
- `/Users/laneyfraass/Buffalo-Projects/src/components/motion/ProgressRing.tsx`

**Global Styles:**

- `/Users/laneyfraass/Buffalo-Projects/src/styles/globals.css`
- `/Users/laneyfraass/Buffalo-Projects/tailwind.config.ts`

**Infrastructure:**

- `/Users/laneyfraass/Buffalo-Projects/app/providers.tsx`
- `/Users/laneyfraass/Buffalo-Projects/src/components/ui/button.tsx`

### Usage Examples

**Pages Using Animations:**

- `/Users/laneyfraass/Buffalo-Projects/app/(public)/home/HomeScreen.tsx`
- `/Users/laneyfraass/Buffalo-Projects/app/(public)/projects/PublicProjectsScreen.tsx`

---

## Quick Component Index

### Entry Animations

```typescript
import { FadeIn, SlideIn, ScaleIn, AnimatedPage } from '@/components/motion'

// Fade in with optional slide
<FadeIn direction="up" delay={0.2}>Content</FadeIn>

// Directional slide
<SlideIn direction="left" distance={32}>Sidebar</SlideIn>

// Scale entry
<ScaleIn type="pop">Modal</ScaleIn>

// Page transitions
<AnimatedPage>Page content</AnimatedPage>
```

### Sequential Animations

```typescript
import { StaggerContainer, StaggerItem } from '@/components/motion'

<StaggerContainer staggerDelay={0.08}>
  {items.map(item => (
    <StaggerItem key={item.id}>{item}</StaggerItem>
  ))}
</StaggerContainer>
```

### Interactive Animations

```typescript
import { AnimatedCard } from '@/components/motion'

<AnimatedCard enableHover enableTap>
  <Card>Hover and tap effects</Card>
</AnimatedCard>
```

### Emphasis Animations

```typescript
import { PulseGlow, PulseBorder, PulseScale, PulseOpacity } from '@/components/motion'

<PulseGlow color="blue" intensity={0.5}>Button</PulseGlow>
<PulseScale scale={[1, 1.1]}>Badge</PulseScale>
<PulseOpacity opacity={[1, 0.5]}>Loading</PulseOpacity>
```

### State Transitions

```typescript
import { MorphIcon, IconTransition, CheckmarkMorph } from '@/components/motion'

<MorphIcon icon={<Spinner />} isVisible={isLoading} />
<IconTransition iconA={<Eye />} iconB={<EyeOff />} showA={visible} />
<CheckmarkMorph isChecked={saved} size={32} />
```

### Progress Indicators

```typescript
import { ProgressRing, ProgressRingMini } from '@/components/motion'

<ProgressRing value={65} size={120} label="Completion" />
<ProgressRingMini value={45} size={24} />
```

---

## Motion Tokens Quick Reference

### Import Motion Config

```typescript
import { MOTION } from "@/config/motion";

// Access presets
MOTION.duration.base; // 250ms
MOTION.easing.easeOut; // [0, 0, 0.2, 1]
MOTION.spring.bouncy; // Spring physics
MOTION.distance.lg; // 24px
```

### Duration Presets

- `instant` (0ms)
- `fast` (150ms)
- `base` (250ms)
- `slow` (350ms)
- `slower` (500ms)
- `slowest` (700ms)

### Easing Functions

- `easeOut` - Most common
- `easeIn` - Exit animations
- `easeInOut` - Full transitions
- `smooth` - Content transitions
- `spring` - Interactive feedback
- `elastic` - Emphasis

### Spring Physics

- `gentle` - Subtle, professional
- `bouncy` - Playful, energetic
- `snappy` - Quick, responsive
- `medium` - Balanced

---

## Accessibility Patterns

### Check for Reduced Motion

```typescript
import { MOTION } from "@/config/motion";

if (MOTION.prefersReducedMotion()) {
  // User prefers reduced motion
}
```

### Conditional Transitions

```typescript
const transition = MOTION.getTransition(
  { duration: 0.3 }, // Normal
  { duration: 0 }, // Reduced motion fallback
);
```

### Conditional Variants

```typescript
const variants = MOTION.getVariants(
  { animate: { scale: 1 } }, // Normal
  { animate: {} }, // Reduced motion fallback
);
```

---

## Best Practices

### DO:

- Use motion tokens from `MOTION` config
- Wrap app in `MotionProvider`
- Test with `prefers-reduced-motion` enabled
- Keep animations under 500ms for most transitions
- Use viewport detection for scroll-triggered animations
- Export motion components from `/components/motion/index.ts`

### DON'T:

- Create custom easing values (use presets)
- Import from `/src/lib/motion.ts` (use `/src/config/motion.ts`)
- Skip accessibility checks
- Animate off-screen content unnecessarily
- Create infinite animations without consideration for battery life

---

## Common Issues & Solutions

### Components Not Animating?

- Ensure `MotionProvider` is in `app/providers.tsx`
- Check `prefers-reduced-motion` setting
- Verify component children are not conditionally rendered

### Animations Too Slow?

- Use `MOTION.duration.fast` (150ms) or `base` (250ms)
- Check if using `slowest` (700ms) inappropriately

### Accessibility Errors?

- Always respect `prefers-reduced-motion`
- Use `MOTION.getTransition()` for conditional animation
- Test with accessibility audit tools

### Performance Issues?

- Avoid animating large lists (use viewport detection)
- Use `transform` and `opacity` only
- Consider lazy-loading heavy animation components

---

## Reference Documents

For comprehensive documentation, see:

1. `MOTION_SYSTEM_AUDIT.md` - Full system overview
2. `MOTION_FILES_REFERENCE.md` - Detailed file-by-file reference

---

## Quick Links to Key Files

**Start here:**

- `/src/config/motion.ts` - Motion token definitions
- `/src/components/motion/index.ts` - Component exports

**Most used components:**

- `/src/components/motion/FadeIn.tsx`
- `/src/components/motion/StaggerContainer.tsx`
- `/src/components/motion/AnimatedCard.tsx`

**Examples:**

- `/app/(public)/home/HomeScreen.tsx`
- `/app/(public)/projects/PublicProjectsScreen.tsx`

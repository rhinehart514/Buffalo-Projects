# Motion Design System - Buffalo Projects

## Architecture Overview

Buffalo Projects uses a **hybrid animation approach**:

- **GSAP** for landing/marketing pages (coming soon, homepage)
- **Framer Motion** for app/workspace interactions

This follows industry best practices (Resend, Vercel, Linear) for balancing performance and developer experience.

---

## Design Philosophy: Resend-Inspired

Our motion design follows these principles:

### 1. **Purposeful, Not Decorative**

- Animations guide attention and communicate state
- Every motion has a clear reason for existing
- No animation for animation's sake

### 2. **Subtle & Natural**

- Ease: `power2.out` (GSAP) or `[0.16, 1, 0.3, 1]` (Framer)
- Duration: 400-600ms for most transitions
- Distance: Small movements (12-24px max)

### 3. **Performance-First**

- Animate only transform and opacity
- Use will-change sparingly
- Respect `prefers-reduced-motion`
- Clean up with `clearProps` after animation

### 4. **Accessibility-First**

- All animations respect `prefers-reduced-motion: reduce`
- Focus states are always visible
- Keyboard navigation is never disrupted

---

## GSAP Usage (Marketing Pages)

### Why GSAP for Landing Pages?

- **Timeline control**: Complex orchestration of sequences
- **Performance**: Hardware-accelerated, optimized for large sequences
- **File size**: Only load on marketing pages, not in app bundle

### Example: Coming Soon Page

```tsx
import { gsap } from "gsap";

useEffect(() => {
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  if (prefersReducedMotion) {
    // Show everything immediately
    gsap.set([...elements], { opacity: 1, y: 0 });
    return;
  }

  const tl = gsap.timeline({
    defaults: {
      ease: "power2.out",
      duration: 0.6,
    },
  });

  // Staggered entrance
  tl.fromTo(
    heroRef.current,
    { opacity: 0, scale: 0.98 },
    { opacity: 1, scale: 1, duration: 0.8 },
  ).fromTo(
    subtitleRef.current,
    { opacity: 0, y: 16 },
    { opacity: 1, y: 0 },
    "-=0.4", // Overlap
  );
}, []);
```

### GSAP Component: `GSAPEntrance`

Location: `/src/components/animations/GSAPEntrance.tsx`

```tsx
<GSAPEntrance from="bottom" stagger={0.1} duration={0.6}>
  <div>Item 1</div>
  <div>Item 2</div>
  <div>Item 3</div>
</GSAPEntrance>
```

**Props:**

- `from`: `'bottom' | 'top' | 'left' | 'right' | 'scale' | 'fade'`
- `stagger`: Time between child animations (seconds)
- `duration`: Animation duration (seconds)
- `delay`: Initial delay before animation starts
- `triggerOnScroll`: Enable ScrollTrigger
- `triggerStart`: When to trigger (default: `'top 80%'`)

---

## Framer Motion Usage (App/Workspace)

### Why Framer Motion for App?

- **React-first**: Declarative, component-based
- **Gestures**: Built-in drag, hover, tap handlers
- **Layout animations**: Automatic FLIP animations
- **Variants**: Clean state-based transitions

### Current Implementation

Location: `/src/components/motion/`

**Available components:**

- `SlideIn` - Entrance animation for panels/modals
- `FadeIn` - Subtle fade entrance
- `ScaleIn` - Scale + fade (for cards)
- `Stagger` - Container for staggered children

### Example: Workspace Canvas Entry

```tsx
import { motion } from "framer-motion";

<motion.div
  initial={{ opacity: 0, y: 20 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{
    duration: 0.5,
    ease: [0.16, 1, 0.3, 1], // Resend-style easing
  }}
>
  <BusinessModelCanvas />
</motion.div>;
```

### Variants Pattern

```tsx
const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
      ease: [0.16, 1, 0.3, 1],
    },
  },
};

<motion.div variants={cardVariants} initial="hidden" animate="visible">
  Content
</motion.div>;
```

---

## Animation Timing Reference

### Resend-Style Easing

**GSAP:**

```js
ease: "power2.out"; // Smooth deceleration
```

**Framer Motion:**

```js
ease: [0.16, 1, 0.3, 1]; // Custom cubic-bezier
```

### Duration Guidelines

| Interaction    | Duration     | Use Case                         |
| -------------- | ------------ | -------------------------------- |
| **50-100ms**   | Instant      | Hover states, focus rings        |
| **200-300ms**  | Quick        | Dropdown open, tooltip show      |
| **400-600ms**  | **Standard** | Page transitions, card entrance  |
| **800-1200ms** | Slow         | Complex sequences, hero entrance |

### Stagger Timing

- **Cards in grid**: 80-120ms (`0.08s - 0.12s`)
- **List items**: 50-80ms
- **Text lines**: 100-150ms
- **Feature highlights**: 120-150ms

---

## Scroll Animations (GSAP ScrollTrigger)

### Enable ScrollTrigger

```tsx
import { ScrollTrigger } from "gsap/dist/ScrollTrigger";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}
```

### Example: Fade In On Scroll

```tsx
<GSAPEntrance from="bottom" triggerOnScroll triggerStart="top 80%">
  <FeatureSection />
</GSAPEntrance>
```

### Custom ScrollTrigger

```tsx
ScrollTrigger.create({
  trigger: element,
  start: "top 80%", // When top of element hits 80% viewport
  end: "bottom 20%",
  onEnter: () => animation.play(),
  once: true, // Only animate once
});
```

---

## Accessibility

### Reduced Motion Support

**Required for all animations:**

```tsx
const prefersReducedMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;

if (prefersReducedMotion) {
  // Instant show, no animation
  gsap.set(elements, { opacity: 1, y: 0 });
  return;
}

// Otherwise, animate normally
```

### Focus Management

- Never animate focus indicators
- Ensure keyboard navigation is unaffected
- Visible focus states during animation

---

## Performance Checklist

✅ **Do:**

- Animate `transform` (translate, scale, rotate)
- Animate `opacity`
- Use `will-change` sparingly
- Clean up with `clearProps: 'all'` after animation
- Respect `prefers-reduced-motion`

❌ **Don't:**

- Animate `width`, `height`, `top`, `left`
- Animate during scroll (use transforms instead)
- Run animations on every scroll event
- Forget to cleanup timelines on unmount

---

## File Organization

```
src/
├── components/
│   ├── animations/
│   │   └── GSAPEntrance.tsx        # Reusable GSAP component
│   ├── motion/
│   │   ├── SlideIn.tsx             # Framer Motion components
│   │   ├── FadeIn.tsx
│   │   ├── ScaleIn.tsx
│   │   └── Stagger.tsx
│   └── pages/
│       └── ComingSoonAnimated.tsx  # GSAP-powered landing page
```

---

## Migration Guide

### Moving from Framer to GSAP (or vice versa)

**When to use GSAP:**

- Landing pages, marketing pages
- Complex timeline-based sequences
- Scroll-triggered animations

**When to use Framer Motion:**

- App UI, workspace interactions
- Layout animations (FLIP)
- Gesture-based interactions (drag, hover)

### Example Migration

**Before (Framer):**

```tsx
<motion.div
  initial={{ opacity: 0, y: 20 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
/>
```

**After (GSAP):**

```tsx
<GSAPEntrance from="bottom" duration={0.6}>
  <div />
</GSAPEntrance>
```

---

## Future Enhancements

### Planned Features

1. **Scroll-linked animations** - Progress indicators
2. **Cursor effects** - Custom cursor for interactive elements
3. **Page transitions** - Smooth route changes
4. **Micro-interactions** - Button ripples, card flips
5. **Loading states** - Skeleton screens with shimmer

### Research

- Study **Linear's** workspace animations
- Analyze **Vercel's** page transitions
- Explore **Stripe's** form interactions

---

## Resources

- [GSAP Docs](https://gsap.com/docs/)
- [Framer Motion Docs](https://www.framer.com/motion/)
- [Resend Design System](https://resend.com) (for inspiration)
- [Web Animation Performance](https://web.dev/animations/)

---

**Created**: November 2025
**Last Updated**: November 2025
**Maintained by**: Buffalo Projects Team 🦬

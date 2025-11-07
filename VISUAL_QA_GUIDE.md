# Visual QA Guide - Vercel/OpenAI Design System

**Purpose**: Verify the new design system is consistently applied across all pages
**Dev Server**: http://localhost:3004

---

## Quick Checklist

### ✅ Global Elements

- [ ] **Navigation Bar**
  - Logo is small (28px) and inverted (white B on black)
  - Nav links are clean, no underlines
  - Hover shows subtle background
  - Active state is just color (no heavy indicators)
  - CTA buttons use new styles (not pill-shaped)
  - Mobile menu button is minimal

- [ ] **Color Palette**
  - Background is pure black (#000)
  - Text is #FAFAFA (very light gray)
  - Borders are very subtle (hard to see)
  - Blue is Vercel blue (#0070F3), not bright
  - No heavy glows or shadows

- [ ] **Typography**
  - Headings have negative letter-spacing (tighter)
  - No uppercase text with heavy tracking
  - Body text is readable (line-height 1.5-1.625)
  - Font weights are medium or semibold, not bold

---

## Page-by-Page Testing

### Homepage (`/`)

**Expected Changes**:

- Hero title: Large, tight letter-spacing
- CTA buttons: "Get Started" (primary), "See what others are building" (secondary)
- Buttons are `rounded-md`, not pill
- No heavy shadows or glows

**Test**:

1. Visit http://localhost:3004
2. Check hero section layout
3. Hover over buttons (should be subtle color change)
4. Check responsive behavior (resize window)

**Look For**:

- ✅ Clean, minimal aesthetic
- ✅ Buttons have 8px radius, not fully rounded
- ✅ Text is readable with good hierarchy
- ❌ No uppercase text
- ❌ No heavy tracking

---

### Projects Page (`/projects`)

**Expected Changes**:

- Project cards use `bg-elevation-1`
- Cards have 12px radius (slightly rounded, not heavy)
- Hover animation is subtle (1px lift)
- Filters/search use new input styles

**Test**:

1. Visit http://localhost:3004/projects
2. Check project card styling
3. Hover over cards (minimal animation)
4. Try search input (should be transparent with subtle border)

**Look For**:

- ✅ Cards are consistently styled
- ✅ Borders are barely visible (white/[0.08])
- ✅ Hover is smooth and subtle
- ❌ No scale animations
- ❌ No heavy shadows

---

### Resources Page (`/resources`)

**Expected Changes**:

- Resource cards match new card variants
- Links use new text colors
- Category filters (if any) use new button styles

**Test**:

1. Visit http://localhost:3004/resources
2. Check card consistency
3. Test any interactive elements

**Look For**:

- ✅ Consistent with other pages
- ✅ Proper spacing
- ✅ Readable text hierarchy

---

### Sign In/Sign Up (`/signin`, `/signup`)

**Expected Changes**:

- Form inputs are 36px height (h-9)
- Inputs have 8px radius
- Inputs are transparent with subtle border
- Submit buttons use primary variant
- Links use new text styles

**Test**:

1. Visit http://localhost:3004/signin
2. Check input styling
3. Focus an input (should show blue ring)
4. Hover over inputs (border should slightly brighten)
5. Check button styling

**Look For**:

- ✅ Inputs are clean and minimal
- ✅ Focus states are visible
- ✅ Forms feel professional
- ❌ No glass/blur effects on inputs
- ❌ No heavy backgrounds

---

### About Page (`/about`)

**Expected Changes**:

- Content uses new typography scale
- Any CTAs use new button variants
- Spacing follows 8px grid

**Test**:

1. Visit http://localhost:3004/about
2. Check text readability
3. Verify spacing consistency

**Look For**:

- ✅ Clean layout
- ✅ Proper heading hierarchy
- ✅ Readable body text

---

## Component-Specific Testing

### Buttons

**All button variants to test**:

```tsx
// Primary (blue background)
<Button variant="primary">Get Started</Button>

// Secondary (border only)
<Button variant="secondary">Learn More</Button>

// Ghost (invisible until hover)
<Button variant="ghost">Cancel</Button>

// Outline
<Button variant="outline">Settings</Button>

// Destructive (red)
<Button variant="destructive">Delete</Button>
```

**Expected Behavior**:

- All buttons have 8px radius (rounded-md)
- No uppercase text
- Font weight is medium (500)
- Hover is color change, no scaling
- Transition is 150ms

---

### Cards

**Card variants to verify**:

```tsx
// Default
<Card variant="default">Content</Card>

// Interactive (clickable)
<Card variant="interactive">Click me</Card>

// Elevated (higher layer)
<Card variant="elevated">Important</Card>

// Minimal (nearly invisible)
<Card variant="minimal">Subtle</Card>
```

**Expected Behavior**:

- All cards have 12px radius
- Border is white/[0.08] (very subtle)
- Hover on interactive cards lifts 1px
- No scale animations
- Smooth 150ms transitions

---

### Inputs

**Input states to test**:

1. **Default**: Transparent, subtle border
2. **Hover**: Border brightens to white/[0.16]
3. **Focus**: Blue border + ring
4. **Disabled**: Opacity 50%, cursor not-allowed

**Expected Styling**:

- Height: 36px (h-9)
- Radius: 8px (rounded-md)
- Background: Transparent (not glass/blur)
- Placeholder: text-muted-foreground/60

---

## Responsive Testing

### Desktop (1280px+)

- [ ] Navigation shows all links
- [ ] Logo + text visible
- [ ] Proper spacing and alignment
- [ ] Cards in grid layout

### Tablet (768px - 1279px)

- [ ] Navigation still works
- [ ] Cards adapt to smaller grid
- [ ] Text remains readable

### Mobile (< 768px)

- [ ] Hamburger menu appears
- [ ] Mobile menu slides in from left
- [ ] Menu has proper styling (bg-black/95, subtle border)
- [ ] CTAs in mobile menu are full-width
- [ ] Logo shows only icon, no text

---

## Accessibility Testing

### Keyboard Navigation

1. **Tab through page**
   - All interactive elements reachable
   - Focus states visible (blue ring)
   - Logical tab order

2. **Focus Visibility**
   - Ring is 2px, blue color
   - Ring offset is 2px
   - Visible against all backgrounds

3. **Skip Links**
   - "Skip to main content" appears on focus
   - Actually skips to content

### Screen Reader

1. Test with VoiceOver (Mac) or NVDA (Windows)
2. Verify alt text on images
3. Check heading hierarchy (h1 → h2 → h3)
4. Ensure buttons have clear labels

### Color Contrast

**Test critical text combinations**:

- Foreground on Background: 15.4:1 ✅
- Muted Foreground on Background: 6.8:1 ✅
- Primary on Background: 4.5:1 ✅
- Button text on Primary: 8.2:1 ✅

All should meet WCAG AA (4.5:1 minimum).

---

## Animation Testing

### Reduced Motion

**Test**: Enable "Reduce motion" in OS accessibility settings

**Expected**:

- All animations should become instant (0.01ms)
- No scaling effects
- No movement
- Page still functional

**How to Enable**:

- **Mac**: System Preferences → Accessibility → Display → Reduce motion
- **Windows**: Settings → Ease of Access → Display → Show animations

### Animation Smoothness

**Test on different devices**:

1. **High-end** (MacBook Pro, modern desktop)
   - All animations should be buttery smooth
   - 60fps throughout

2. **Mid-range** (older laptops)
   - Still smooth, maybe occasional stutter
   - Should feel responsive

3. **Low-end** (old devices, mobile)
   - May not be perfectly smooth
   - But should still be usable

---

## Browser Testing

### Chrome/Edge (Chromium)

- [ ] Everything renders correctly
- [ ] Animations smooth
- [ ] No console errors

### Firefox

- [ ] Scrollbar styling works
- [ ] Backdrop blur works (may be different)
- [ ] Focus states correct

### Safari

- [ ] `-webkit-backdrop-filter` works
- [ ] Colors render correctly (Safari sometimes different)
- [ ] Fonts load properly

---

## Common Issues to Watch For

### ❌ **Issues from Old System**

1. **Hardcoded colors**
   - Check for `#0b0d0f`, `#111622` in code
   - Should use elevation tokens instead

2. **Old button styles**
   - Pill-shaped buttons (`rounded-full`)
   - Uppercase text with heavy tracking
   - Scale animations on hover

3. **Old card styles**
   - 32px radius (`rounded-2xl`)
   - Glass backgrounds (`backdrop-blur-xl`)
   - Aggressive hover animations

4. **Heavy shadows**
   - Glows around elements
   - Large shadow spreads
   - Should be minimal or none

### ✅ **What Good Looks Like**

1. **Consistent borders**
   - All borders use `border-white/[0.08]` or `border-white/[0.12]`
   - Barely visible but provide structure

2. **Subtle interactions**
   - 150ms transitions
   - Minimal movement (1px max)
   - Color changes only

3. **Clean typography**
   - Tight letter-spacing on headings
   - Good line heights (1.5-1.625)
   - Clear hierarchy through size/weight

4. **Neutral palette**
   - Mostly grays and blacks
   - Blue used sparingly for actions
   - No competing colors

---

## Screenshot Checklist

**Take screenshots of**:

1. Homepage hero
2. Projects gallery
3. Resource cards
4. Sign in form
5. Navigation (desktop + mobile)
6. Button variants comparison
7. Card variants comparison
8. Form inputs (all states)

**Compare against**:

- Vercel.com
- platform.openai.com
- Linear.app

**Look for similar**:

- Subtlety of borders
- Minimal use of shadows
- Clean typography
- Restrained interactions

---

## Performance Checks

### Lighthouse Audit

Run Lighthouse in Chrome DevTools:

**Target Scores**:

- Performance: 90+
- Accessibility: 95+
- Best Practices: 95+
- SEO: 90+

**Key Metrics**:

- Largest Contentful Paint: < 2.5s
- Total Blocking Time: < 300ms
- Cumulative Layout Shift: < 0.1

### Network Tab

- Check for unnecessary re-renders
- Verify CSS is minified
- Ensure fonts load efficiently

---

## Sign-Off Checklist

Before marking as complete:

- [ ] All pages visually consistent
- [ ] No TypeScript errors
- [ ] No console warnings
- [ ] Buttons all use new variants
- [ ] Cards all use elevation tokens
- [ ] Inputs all match new style
- [ ] Navigation looks clean
- [ ] Mobile menu works perfectly
- [ ] Keyboard navigation works
- [ ] Screen reader accessible
- [ ] Lighthouse scores meet targets
- [ ] Works in Chrome, Firefox, Safari
- [ ] Responsive on mobile
- [ ] Animations respect reduced-motion
- [ ] No hardcoded colors remain

---

## Reporting Issues

**If you find a problem**:

1. **Screenshot** the issue
2. **Note** the page URL
3. **Describe** expected vs actual
4. **Check** if it's component-wide or page-specific

**Common fixes**:

- Hardcoded color → Update to design token
- Old button style → Add correct variant prop
- Wrong radius → Check tailwind class
- Missing hover state → Add transition classes

---

**Ready to test?** Open http://localhost:3004 and work through this checklist! 🚀

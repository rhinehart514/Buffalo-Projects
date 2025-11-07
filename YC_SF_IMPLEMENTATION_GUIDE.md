# YC/SF Implementation Quick Start

**Fast reference for implementing YC/SF design patterns in Buffalo Projects**

---

## 🎯 Core Principles (memorize these)

```typescript
const YC_RULES = {
  1: "Pure black backgrounds (#000000)",
  2: "15px body text (not 16px)",
  3: "Borders at 0.08-0.12 opacity",
  4: "150-200ms transitions",
  5: "One accent color (blue #0070F3)",
  6: "Generous spacing (24px+ between sections)",
  7: "No gradients, no heavy shadows",
} as const;
```

---

## 🚀 Quick Start

### 1. Import YC Components

```tsx
import {
  YCButton,
  YCCard,
  YCInput,
  YCBadge,
} from "@/components/yc";
```

### 2. Use Consistent Colors

```tsx
// Text hierarchy
<h1 className="text-white">Primary heading</h1>
<p className="text-white/70">Body text</p>
<span className="text-white/50">Meta text</span>

// Backgrounds
<div className="bg-black">Canvas</div>
<div className="bg-[#0A0A0A]">Elevated surface</div>

// Borders
<div className="border border-white/10">Default border</div>
<div className="border border-white/20 hover:border-white/30">Hover state</div>
```

### 3. Standard Button Pattern

```tsx
// Primary action
<YCButton>Get Started</YCButton>

// Secondary action
<YCButton variant="secondary">Learn More</YCButton>

// Low emphasis
<YCButton variant="ghost">Cancel</YCButton>

// Destructive
<YCButton variant="danger">Delete</YCButton>
```

### 4. Card Pattern

```tsx
<YCCard>
  <YCCardHeader>
    <YCCardTitle>Project Name</YCCardTitle>
    <YCCardDescription>Brief description</YCCardDescription>
  </YCCardHeader>
  <YCCardContent>
    {/* Main content */}
  </YCCardContent>
  <YCCardFooter>
    <YCButton variant="secondary" size="sm">View</YCButton>
  </YCCardFooter>
</YCCard>
```

### 5. Form Pattern

```tsx
<form className="space-y-6">
  <YCInput
    label="Project Name"
    placeholder="Enter name..."
    helperText="Choose a descriptive name"
  />

  <YCTextarea
    label="Description"
    placeholder="Tell us more..."
    rows={4}
  />

  <YCButton type="submit">Save Changes</YCButton>
</form>
```

---

## 📐 Spacing System

```tsx
// Use Tailwind's spacing scale (4px base)
const SPACING = {
  xs: 'gap-1',   // 4px
  sm: 'gap-2',   // 8px
  md: 'gap-4',   // 16px
  lg: 'gap-6',   // 24px
  xl: 'gap-12',  // 48px
  '2xl': 'gap-24', // 96px
};

// Vertical spacing
<div className="space-y-4">  {/* 16px between children */}
  <div>Item 1</div>
  <div>Item 2</div>
</div>

// Horizontal spacing
<div className="flex gap-4">  {/* 16px between children */}
  <div>Item 1</div>
  <div>Item 2</div>
</div>
```

---

## 🎨 Color Tokens

```tsx
// Background layers
bg-black              // #000000 - Canvas
bg-[#0A0A0A]         // Elevated surfaces
bg-[#171717]         // Hover states

// Text
text-white           // Primary text
text-white/80        // Emphasized secondary
text-white/60        // Secondary text
text-white/40        // Tertiary/meta text

// Borders
border-white/10      // Default (barely visible)
border-white/20      // Hover (noticeable)
border-white/40      // Active/focus (clear)

// Accent colors (use sparingly!)
bg-[#0070F3]         // Blue (primary actions)
bg-[#10A37F]         // Green (success)
bg-[#F59E0B]         // Amber (warning)
bg-[#EF4444]         // Red (error)
```

---

## 📝 Typography Scale

```tsx
// Display - Hero sections
<h1 className="text-5xl font-semibold tracking-tight text-white">
  Hero Heading
</h1>

// H1 - Page titles
<h1 className="text-3xl font-semibold tracking-tight text-white">
  Page Title
</h1>

// H2 - Section titles
<h2 className="text-2xl font-semibold text-white">
  Section Title
</h2>

// H3 - Subsections
<h3 className="text-xl font-semibold text-white">
  Subsection
</h3>

// Body - Default text (15px!)
<p className="text-[0.9375rem] text-white/70">
  This is body text.
</p>

// Small - Captions, helper text
<p className="text-sm text-white/60">
  Helper text or caption
</p>

// Label - Form labels, uppercase
<label className="text-xs uppercase tracking-wide text-white/50">
  Input Label
</label>
```

---

## 🎭 Common Patterns

### Navigation

```tsx
<nav className="fixed top-0 h-16 w-full border-b border-white/10 bg-black/80 backdrop-blur-md">
  <div className="container flex h-full items-center justify-between">
    <div className="text-lg font-semibold text-white">Logo</div>
    <div className="flex gap-6">
      <a className="text-sm text-white/60 hover:text-white transition-colors">
        Link
      </a>
    </div>
  </div>
</nav>
```

### List Items

```tsx
<div className="space-y-1">
  {items.map(item => (
    <button
      key={item.id}
      className="
        w-full text-left
        flex items-center gap-3
        px-3 py-2
        rounded-md
        text-sm text-white/80
        hover:bg-white/5 hover:text-white
        transition-all duration-150
      "
    >
      {item.name}
    </button>
  ))}
</div>
```

### Status Indicator

```tsx
<div className="flex items-center gap-2">
  <YCDot variant="green" />
  <span className="text-sm text-white/80">Active</span>
</div>
```

### Stat Card (Dashboard)

```tsx
<YCCard>
  <div className="flex items-center justify-between mb-4">
    <span className="text-xs uppercase tracking-wide text-white/50">
      Total Projects
    </span>
    <svg className="w-5 h-5 text-white/40">{/* Icon */}</svg>
  </div>
  <div className="mb-2">
    <p className="text-3xl font-semibold text-white">127</p>
  </div>
  <div className="flex items-center gap-1">
    <span className="text-xs text-green-400">+12%</span>
    <span className="text-xs text-white/40">from last month</span>
  </div>
</YCCard>
```

### Modal/Dialog

```tsx
<motion.div
  initial={{ opacity: 0, scale: 0.95 }}
  animate={{ opacity: 1, scale: 1 }}
  exit={{ opacity: 0, scale: 0.95 }}
  transition={{ duration: 0.2 }}
  className="
    bg-[#0A0A0A]
    border border-white/10
    rounded-lg
    p-6
    max-w-md
    shadow-xl
  "
>
  <h2 className="text-xl font-semibold text-white mb-4">
    Dialog Title
  </h2>
  <p className="text-sm text-white/60 mb-6">
    Dialog content goes here.
  </p>
  <div className="flex gap-2 justify-end">
    <YCButton variant="ghost">Cancel</YCButton>
    <YCButton>Confirm</YCButton>
  </div>
</motion.div>
```

---

## ⚡ Animation Guidelines

```tsx
// Hover transitions (fast)
className="transition-all duration-150 hover:bg-white/5"

// Content transitions (normal)
<motion.div
  initial={{ opacity: 0, y: 8 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.2 }}
>

// Button press (instant feedback)
<motion.button
  whileTap={{ scale: 0.98 }}
  transition={{ duration: 0.1 }}
>

// Loading spinner
<motion.svg
  animate={{ rotate: 360 }}
  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
>
```

---

## 🔧 Layout Utilities

```tsx
// Container
<div className="container mx-auto max-w-6xl px-6 py-12">
  {/* Content */}
</div>

// Section spacing
<section className="py-16 md:py-24">
  {/* Section content */}
</section>

// Grid layouts
<div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
  {/* Cards */}
</div>

// Flex utilities
<div className="flex items-center justify-between gap-4">
  {/* Items */}
</div>

// Stack (vertical)
<div className="flex flex-col gap-4">
  {/* Stacked items */}
</div>
```

---

## ♿ Accessibility

```tsx
// Focus states (required!)
className="
  focus-visible:outline-none
  focus-visible:ring-2
  focus-visible:ring-white/50
  focus-visible:ring-offset-2
  focus-visible:ring-offset-black
"

// Keyboard navigation
<button
  onKeyDown={(e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      // Handle action
    }
  }}
>

// ARIA labels
<button aria-label="Close dialog">
  <XIcon />
</button>

// Screen reader text
<span className="sr-only">
  Loading...
</span>
```

---

## 🚫 Common Mistakes to Avoid

```tsx
// ❌ DON'T: Use 16px body text
<p className="text-base">  // This is 16px

// ✅ DO: Use 15px body text
<p className="text-[0.9375rem]">  // This is 15px

// ❌ DON'T: Heavy borders
<div className="border-2 border-white">

// ✅ DO: Subtle borders
<div className="border border-white/10">

// ❌ DON'T: Colorful gradients
<div className="bg-gradient-to-r from-blue-500 to-purple-600">

// ✅ DO: Monochrome with subtle elevation
<div className="bg-[#0A0A0A]">

// ❌ DON'T: Slow animations
transition={{ duration: 0.5 }}

// ✅ DO: Fast, responsive animations
transition={{ duration: 0.15 }}

// ❌ DON'T: Multiple accent colors
<div className="text-blue-500 bg-purple-500 border-green-500">

// ✅ DO: One accent color, used sparingly
<div className="text-white bg-black border-white/10">
  <span className="text-[#0070F3]">View more</span>
</div>
```

---

## 📦 Component Checklist

When creating new components, ensure:

- [ ] Uses `bg-black` or `bg-[#0A0A0A]` for backgrounds
- [ ] Text is `text-white` with appropriate opacity (60-80%)
- [ ] Borders are `border-white/10` (subtle)
- [ ] Hover states lighten borders to `border-white/20`
- [ ] Focus states have visible rings
- [ ] Transitions are 150-200ms
- [ ] Font size is 15px for body text
- [ ] Spacing follows 4px grid (use gap-4, gap-6, etc.)
- [ ] One accent color maximum
- [ ] No gradients or heavy shadows
- [ ] Active states use `scale(0.98)`
- [ ] Disabled states have 40% opacity

---

## 🎓 Learning Resources

### Inspect these sites for inspiration:

1. **Vercel** (vercel.com)
   - Perfect monochrome
   - Subtle borders
   - Fast transitions

2. **Linear** (linear.app)
   - Clean lists
   - Elegant hover states
   - Information density

3. **Stripe Docs** (stripe.com/docs)
   - Clear typography
   - Code examples
   - API reference design

4. **Railway** (railway.app)
   - Dark mode excellence
   - Status indicators
   - Dashboard patterns

---

## 🔗 Quick Links

- **Full Design System Guide**: `/YC_SF_DESIGN_SYSTEM.md`
- **Component Demo**: `http://localhost:3000/design-system`
- **Tailwind Config**: `/tailwind.config.ts`
- **Global Styles**: `/src/styles/globals.css`
- **Motion Config**: `/src/config/motion.ts`

---

## 💡 Pro Tips

1. **Start with black**: Begin every design on pure black (`#000000`)
2. **Add white sparingly**: Use white at 60-80% opacity for hierarchy
3. **One accent**: Pick one color (usually blue) and stick to it
4. **Fast feedback**: Every hover should respond in 150ms or less
5. **Generous space**: When in doubt, add more space between sections
6. **Subtle borders**: Borders should be barely visible (0.08-0.12 opacity)
7. **No decoration**: Every element must serve a purpose
8. **Mobile first**: Start with mobile, scale up to desktop

---

**Remember: The best interface is invisible. Make it fast, make it clear, get out of the way.**

🦬 Buffalo Projects - Built with YC/SF aesthetic

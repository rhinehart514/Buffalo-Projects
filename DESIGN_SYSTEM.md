# Buffalo Projects Design System

A comprehensive design system built on **shadcn/ui** and **Tailwind CSS** that implements Buffalo Projects branding and UX standards.

## 🎨 Overview

Our design system provides:
- **Consistent UI components** across the entire platform
- **Buffalo branding** integrated at the component level
- **Accessibility-first** approach with WCAG 2.1 AA compliance
- **Dark mode optimized** for reduced eye strain
- **Performance-optimized** with tree-shaking and code splitting

## 📦 Tech Stack

- **shadcn/ui**: Component library built on Radix UI primitives
- **Tailwind CSS**: Utility-first CSS framework
- **Framer Motion**: Animation library for smooth interactions
- **class-variance-authority**: Type-safe variant management
- **tailwind-merge**: Intelligent Tailwind class merging

## 🚀 Getting Started

### Installation

The design system is already configured in this project. To use it:

```tsx
import { Button, BuffaloCard, BuffaloHero } from '@/components/design-system';
```

### Test Page

Visit `/design-system` to see all components in action:

```bash
npm run dev
# Navigate to http://localhost:5173/design-system
```

## 📚 Components

### Core Components

#### Button
```tsx
<Button variant="primary" size="lg">
  Get Started
</Button>
```

**Variants:** `primary`, `secondary`, `outline`, `ghost`, `success`, `destructive`, `hero`
**Sizes:** `sm`, `default`, `lg`, `xl`, `hero`, `icon`
**Props:** `loading`, `leftIcon`, `rightIcon`, `animate`

#### BuffaloCard
```tsx
<BuffaloCard variant="elevated" padding="lg" hover>
  <h3>Card Title</h3>
  <p>Card content</p>
</BuffaloCard>
```

**Variants:** `default`, `elevated`, `glass`, `bordered`
**Padding:** `none`, `sm`, `md`, `lg`, `xl`

#### BuffaloHero
```tsx
<BuffaloHero
  title="Buffalo Projects"
  subtitle="Design System"
  description="Build faster with our comprehensive component library"
  primaryCTA={{
    text: 'Get Started',
    onClick: () => navigate('/workspace')
  }}
  badge={{
    icon: <span>🦬</span>,
    text: 'Built in Buffalo, NY'
  }}
/>
```

#### BuffaloNavigation
```tsx
<BuffaloNavigation
  logoText="Buffalo Projects"
  links={[
    { label: 'Projects', href: '/projects' },
    { label: 'Resources', href: '/resources' },
    { label: 'About', href: '/about' },
  ]}
  primaryCTA={{
    text: 'Start Free',
    onClick: () => {}
  }}
/>
```

#### BuffaloSection
```tsx
<BuffaloSection variant="gradient" padding="lg" maxWidth="xl">
  <h2>Section Content</h2>
</BuffaloSection>
```

**Variants:** `default`, `dark`, `gradient`
**Padding:** `sm`, `md`, `lg`, `xl`
**Max Width:** `sm`, `md`, `lg`, `xl`, `2xl`, `full`

### Form Components

All shadcn/ui form components are available:
- `Input`
- `Textarea`
- `Label`
- `Select`
- `Badge`
- `Dialog`
- `DropdownMenu`
- `Separator`

## 🎨 Design Tokens

### Colors

```js
// Buffalo Brand Colors
'buffalo-blue': '#003DA5'
'buffalo-red': '#C8102E'
'buffalo-white': '#FFFFFF'

// Environment Colors
snow: '#FAFBFC'      // Buffalo winters
steel: '#64748B'     // Industrial heritage
lake: '#0EA5E9'      // Lake Erie
grass: '#10B981'     // Parks & progress
sunrise: '#F59E0B'   // New beginnings
dusk: '#8B5CF6'      // Evening sky
```

### Typography Scale

```css
text-display     /* 2.5rem / 4rem (mobile/desktop) */
text-title       /* 2rem / 3rem */
text-heading     /* 1.5rem / 2rem */
text-subheading  /* 1.25rem / 1.5rem */
text-body        /* 1rem / 1.125rem */
text-caption     /* 0.875rem */
text-micro       /* 0.75rem */
```

### Spacing

Based on a **4px grid system** (Apple HIG compliant):
- Base unit: `0.25rem` (4px)
- Touch targets: Minimum `44px` (11 units)

## 🎭 Animation

All components use smooth, Apple-inspired animations:

```tsx
// Automatic animation on most components
<Button variant="primary" animate={true}>
  Animated Button
</Button>

// Custom animations with Framer Motion
<motion.div
  initial={{ opacity: 0, y: 20 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.3 }}
>
  Content
</motion.div>
```

## 📱 Responsive Design

All components are mobile-first and fully responsive:

```tsx
// Automatic responsive behavior
<BuffaloHero
  title="Responsive by default"
  description="Optimized for all screen sizes"
/>

// Custom responsive classes
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
  {/* Content */}
</div>
```

## ♿ Accessibility

Every component includes:
- ✅ Keyboard navigation
- ✅ Screen reader support
- ✅ Focus indicators
- ✅ ARIA attributes
- ✅ Color contrast (WCAG AA)

## 🔧 Customization

### Extending Components

```tsx
import { Button, buttonVariants } from '@/components/design-system';

// Use the variant function directly
const myCustomButton = buttonVariants({
  variant: 'primary',
  size: 'lg',
  className: 'my-custom-class'
});
```

### Tailwind Configuration

Edit `tailwind.config.js` to customize the design system:

```js
theme: {
  extend: {
    colors: {
      // Add custom colors
    },
    fontSize: {
      // Add custom font sizes
    }
  }
}
```

## 📖 Best Practices

1. **Use semantic components**: Prefer `<BuffaloHero>` over custom divs
2. **Leverage variants**: Don't create custom styles for common patterns
3. **Follow spacing system**: Use `p-4`, `m-6`, etc. from our 4px grid
4. **Test accessibility**: Use keyboard navigation and screen readers
5. **Optimize images**: Use WebP format and lazy loading

## 🐛 Troubleshooting

### Import Issues
If you see import errors, ensure path aliases are configured:

```ts
// vite.config.ts
resolve: {
  alias: {
    '@': path.resolve(__dirname, './src'),
  }
}
```

### Tailwind Classes Not Working
Ensure Tailwind is scanning the right files:

```js
// tailwind.config.js
content: [
  "./index.html",
  "./src/**/*.{js,ts,jsx,tsx}",
]
```

## 🔗 Resources

- [shadcn/ui Documentation](https://ui.shadcn.com)
- [Tailwind CSS Documentation](https://tailwindcss.com)
- [Radix UI Documentation](https://www.radix-ui.com)
- [Framer Motion Documentation](https://www.framer.com/motion)

## 📝 License

Built for Buffalo Projects. All rights reserved.

---

**Built with ❤️ in Buffalo, NY** 🦬

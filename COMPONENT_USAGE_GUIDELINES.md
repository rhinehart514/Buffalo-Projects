# Buffalo Projects - Component Usage Guidelines

**Date**: November 6, 2025
**Status**: Active Guidelines
**Purpose**: Decision trees, usage patterns, and best practices for Buffalo Projects component library

---

## Table of Contents

1. [Core UI Components](#core-ui-components)
   - [Button Decision Tree](#button-decision-tree)
   - [Card Decision Tree](#card-decision-tree)
   - [Input Decision Tree](#input-decision-tree)
2. [Motion Components](#motion-components)
3. [Layout Patterns](#layout-patterns)
4. [Anti-Patterns](#anti-patterns)
5. [Accessibility Guidelines](#accessibility-guidelines)
6. [Performance Best Practices](#performance-best-practices)

---

## Core UI Components

### Button Decision Tree

```
Need a clickable action?
├─ Is it navigation to another page?
│  ├─ YES → Use Next.js <Link> with button styling
│  │         import Link from 'next/link'
│  │         <Link href="/..." className={buttonVariants({ variant: 'primary' })}>
│  └─ NO → Continue ↓
│
├─ Is it the primary action on the page?
│  ├─ YES → <Button variant="primary">
│  │         • Only ONE primary button per screen
│  │         • Usually bottom-right or center
│  │         • Examples: "Save", "Submit", "Get Started"
│  └─ NO → Continue ↓
│
├─ Is it destructive (delete, remove, cancel)?
│  ├─ YES → <Button variant="destructive">
│  │         • Always confirm destructive actions
│  │         • Use with confirmation dialog
│  │         • Examples: "Delete Project", "Remove User"
│  └─ NO → Continue ↓
│
├─ Is it a success/positive confirmation?
│  ├─ YES → <Button variant="success">
│  │         • Examples: "Approve", "Confirm", "Accept"
│  └─ NO → Continue ↓
│
├─ Is it a secondary action?
│  ├─ YES → <Button variant="secondary" | "outline">
│  │         • Use secondary for medium emphasis
│  │         • Use outline for lower emphasis
│  │         • Examples: "Cancel", "Back", "Skip"
│  └─ NO → Continue ↓
│
├─ Is it a subtle action in dense UI?
│  ├─ YES → <Button variant="ghost">
│  │         • Use for table actions, dropdowns
│  │         • Examples: "Edit", "Share", "Options"
│  └─ NO → Continue ↓
│
└─ Is it text-only without background?
   └─ YES → <Button variant="link">
            • Use for inline actions
            • Examples: "Learn more", "Show details"
```

#### Button Size Selection

```
What's the context?
├─ Hero/Landing page CTA → size="xl" (48px)
├─ Standard form/page action → size="lg" (40px) [DEFAULT]
├─ Inline actions, cards → size="md" (36px)
├─ Dense UI, tables → size="sm" (32px)
├─ Very compact UI → size="xs" (28px)
└─ Icon-only → size="icon" (36×36px square)
```

#### Button Usage Examples

**✅ GOOD - Clear hierarchy**

```tsx
// Primary action (one per page)
<Button variant="primary" size="lg">
  Save Project
</Button>

// Secondary action (multiple allowed)
<Button variant="secondary" size="lg">
  Cancel
</Button>

// Tertiary action (subtle)
<Button variant="ghost" size="md">
  Preview
</Button>
```

**❌ BAD - Multiple primary buttons**

```tsx
// ❌ Don't use multiple primary buttons
<Button variant="primary">Save</Button>
<Button variant="primary">Publish</Button>
<Button variant="primary">Share</Button>

// ✅ Instead, use hierarchy
<Button variant="primary">Publish</Button>  {/* Main action */}
<Button variant="secondary">Save Draft</Button>
<Button variant="ghost">Share</Button>
```

**✅ GOOD - Icon-only with label**

```tsx
<Button variant="ghost" size="icon" aria-label="Close dialog">
  <X className="h-4 w-4" />
</Button>
```

**❌ BAD - Icon-only without label**

```tsx
// ❌ Screen readers can't understand this
<Button variant="ghost" size="icon">
  <X className="h-4 w-4" />
</Button>
```

---

### Card Decision Tree

```
Need a container for content?
├─ Is it clickable/interactive?
│  ├─ YES → <Card variant="interactive">
│  │         • Entire card is clickable
│  │         • Add hover effects
│  │         • Use semantic HTML: <Card asChild><Link href="...">
│  │         • Examples: Project cards, resource cards
│  └─ NO → Continue ↓
│
├─ Does it need visual prominence?
│  ├─ HIGH → <Card variant="elevated">
│  │         • Use for hero cards, featured content
│  │         • Has shadow and higher contrast
│  │         • Examples: Pricing cards, feature callouts
│  │
│  ├─ MEDIUM → <Card variant="default">
│  │         • Standard card for most content
│  │         • Examples: Forms, sections, content blocks
│  │
│  └─ LOW → <Card variant="minimal" | "ghost">
│           • Minimal: Very subtle, nearly invisible
│           • Ghost: Transparent until hover
│           • Examples: Secondary content, nested cards
│
└─ Is it just a border?
   └─ YES → <Card variant="outline">
            • Border only, no background
            • Examples: Empty states, placeholders
```

#### Card Component Structure

**Anatomy**:

```tsx
<Card>
  <CardHeader>
    <CardTitle>Heading</CardTitle>
    <CardDescription>Subheading (optional)</CardDescription>
  </CardHeader>
  <CardContent>{/* Main content */}</CardContent>
  <CardFooter>{/* Actions (optional) */}</CardFooter>
</Card>
```

#### Card Usage Examples

**✅ GOOD - Interactive card with semantic HTML**

```tsx
<Card variant="interactive" asChild>
  <Link href={`/projects/${project.id}`}>
    <CardHeader>
      <CardTitle>{project.name}</CardTitle>
      <CardDescription>{project.description}</CardDescription>
    </CardHeader>
    <CardContent>
      <Badge>{project.stage}</Badge>
    </CardContent>
  </Link>
</Card>
```

**❌ BAD - Div-based clickable card**

```tsx
// ❌ Not semantic, bad for accessibility
<Card variant="interactive" onClick={() => router.push('/...')}>
  <CardHeader>...</CardHeader>
</Card>

// ✅ Better - semantic link
<Card variant="interactive" asChild>
  <Link href="/...">
    <CardHeader>...</CardHeader>
  </Link>
</Card>
```

**✅ GOOD - Nested card hierarchy**

```tsx
<Card variant="elevated">
  {" "}
  {/* Outer: prominent */}
  <CardHeader>
    <CardTitle>Project Details</CardTitle>
  </CardHeader>
  <CardContent className="space-y-4">
    <Card variant="minimal">
      {" "}
      {/* Inner: subtle */}
      <CardContent>Section 1</CardContent>
    </Card>
    <Card variant="minimal">
      {" "}
      {/* Inner: subtle */}
      <CardContent>Section 2</CardContent>
    </Card>
  </CardContent>
</Card>
```

---

### Input Decision Tree

```
Need user text input?
├─ Is it a single line of text?
│  ├─ YES → <Input />
│  │         • Email, name, URL, etc.
│  │         • Use appropriate type prop
│  │         • Examples: <Input type="email" />
│  └─ NO → Continue ↓
│
├─ Is it multiple lines of text?
│  ├─ YES → <Textarea />
│  │         • Use for long-form text
│  │         • Examples: Description, bio, feedback
│  └─ NO → Continue ↓
│
├─ Is it a selection from options?
│  ├─ Few options (< 5) → <RadioGroup />
│  │                       • Visible options
│  │                       • Examples: Size, priority
│  │
│  ├─ Many options (> 5) → <Select />
│  │                       • Dropdown menu
│  │                       • Examples: Country, category
│  │
│  └─ Multiple selections → <Checkbox /> (multiple)
│                           • Examples: Tags, features
│
└─ Is it a boolean choice?
   └─ YES → <Switch /> or <Checkbox />
            • Switch: Settings, toggles
            • Checkbox: Consent, agreements
```

#### Input Size Selection

```
What's the context?
├─ Hero form (landing page) → inputSize="xl" (52px)
├─ Standard form → inputSize="lg" (48px) [DEFAULT]
├─ Inline editing → inputSize="md" (44px)
└─ Compact form/table → inputSize="sm" (40px)
```

#### Input Usage Examples

**✅ GOOD - Input with label and error**

```tsx
<div className="space-y-2">
  <Label htmlFor="email">Email</Label>
  <Input
    id="email"
    type="email"
    placeholder="you@example.com"
    error={errors.email?.message}
    aria-invalid={!!errors.email}
  />
  {errors.email && (
    <p className="text-sm text-destructive">{errors.email.message}</p>
  )}
</div>
```

**❌ BAD - Input without label**

```tsx
// ❌ No label - bad for accessibility
<Input placeholder="Enter your email" />

// ✅ Better - always use labels
<Label htmlFor="email">Email</Label>
<Input id="email" placeholder="you@example.com" />
```

**✅ GOOD - Input with prefix/suffix**

```tsx
<Input
  prefix={<Mail className="h-4 w-4" />}
  type="email"
  placeholder="Email address"
/>

<Input
  type="url"
  placeholder="Website"
  suffix={<ExternalLink className="h-4 w-4" />}
/>
```

---

## Motion Components

### When to Use Motion

```
Should this element animate?
├─ Is it entering/exiting the DOM?
│  ├─ YES → Use <AnimatePresence> + motion variants
│  │         • Modals, dialogs, popovers
│  │         • Toast notifications
│  │         • Examples: fadeIn, slideUp, scaleIn
│  └─ NO → Continue ↓
│
├─ Is it a page transition?
│  ├─ YES → <PageTransition> wrapper
│  │         • Wrap page content
│  │         • Automatic fade + slide
│  │         • Use on route changes
│  └─ NO → Continue ↓
│
├─ Is it scroll-triggered?
│  ├─ YES → <ScrollReveal>
│  │         • Reveals on scroll into view
│  │         • Examples: Feature sections, testimonials
│  └─ NO → Continue ↓
│
├─ Is it text that needs emphasis?
│  ├─ YES → <RevealText>
│  │         • Animates text character by character
│  │         • Examples: Hero headlines, titles
│  └─ NO → Continue ↓
│
└─ Is it a hover effect?
   └─ YES → Use motion.div with whileHover
            • Subtle scale or lift
            • Examples: Cards, buttons
```

### Motion Decision Tree

```
Choose animation type:
├─ Entering screen → variants.fadeIn or variants.slideUp
├─ Exiting screen → Reverse of enter (automatic with AnimatePresence)
├─ Hover effect → whileHover={{ scale: 1.05, y: -2 }}
├─ Tap effect → whileTap={{ scale: 0.98 }}
├─ Scroll-triggered → <ScrollReveal>
└─ Staggered list → variants.staggerChildren (parent) + variants.staggerItem (children)
```

### Motion Usage Examples

**✅ GOOD - Modal with enter/exit animation**

```tsx
<AnimatePresence>
  {isOpen && (
    <Dialog>
      <DialogContent
        as={motion.div}
        variants={variants.slideUp}
        initial="initial"
        animate="animate"
        exit="exit"
      >
        {/* Dialog content */}
      </DialogContent>
    </Dialog>
  )}
</AnimatePresence>
```

**❌ BAD - Overanimating everything**

```tsx
// ❌ Too much motion - jarring
<motion.div animate={{ rotate: 360, scale: [1, 1.5, 1] }}>
  <Button>Click me</Button>  {/* Button already has motion */}
</motion.div>

// ✅ Better - subtle, purposeful
<Button>Click me</Button>  {/* Built-in hover animation */}
```

**✅ GOOD - Staggered list animation**

```tsx
<motion.ul
  variants={variants.staggerChildren}
  initial="initial"
  animate="animate"
>
  {items.map((item) => (
    <motion.li key={item.id} variants={variants.staggerItem}>
      {item.name}
    </motion.li>
  ))}
</motion.ul>
```

**⚠️ IMPORTANT - Respect reduced motion**

```tsx
// ✅ All motion components respect prefers-reduced-motion
// Users with motion sensitivity get instant appearance
<motion.div
  initial={{ opacity: 0, y: 20 }}
  animate={{ opacity: 1, y: 0 }}
  // Automatically becomes instant if prefers-reduced-motion: reduce
/>
```

---

## Layout Patterns

### Container Selection

```
Choose container width:
├─ Full-width content (hero, images) → No container, use w-full
├─ Reading content (articles, text) → container.sm (640px)
├─ Standard forms/pages → container.md (768px)
├─ Dashboard, data tables → container.lg (1024px)
└─ Very wide layouts → container.xl (1280px)
```

### Spacing Patterns

**Vertical Spacing** (Stack):

```tsx
// ✅ Use semantic spacing utilities
<div className="space-y-4">
  {" "}
  {/* 16px between children */}
  <Card>...</Card>
  <Card>...</Card>
</div>

// Common spacing scale:
// space-y-2  → 8px   (tight - form labels)
// space-y-4  → 16px  (default - form fields, list items)
// space-y-6  → 24px  (relaxed - card content)
// space-y-8  → 32px  (loose - section content)
// space-y-12 → 48px  (generous - major sections)
```

**Section Spacing**:

```tsx
// ✅ Consistent section padding
<section className="py-12 md:py-20">
  {" "}
  {/* Mobile: 48px, Desktop: 80px */}
  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">{/* Content */}</div>
</section>

// Section spacing scale:
// py-8 md:py-12   → Compact (footer, secondary sections)
// py-12 md:py-20  → Default (standard sections)
// py-16 md:py-32  → Hero (landing page hero sections)
```

### Layout Usage Examples

**✅ GOOD - Consistent container + spacing**

```tsx
<section className="py-12 md:py-20">
  <div className="max-w-5xl mx-auto px-4 sm:px-6">
    <div className="space-y-8">
      <h2 className="text-3xl font-bold">Section Title</h2>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <Card>...</Card>
        <Card>...</Card>
        <Card>...</Card>
      </div>
    </div>
  </div>
</section>
```

**❌ BAD - Inconsistent spacing**

```tsx
// ❌ Manual margins everywhere
<section style={{ paddingTop: '45px', paddingBottom: '67px' }}>
  <div style={{ maxWidth: '843px', margin: '0 auto' }}>
    <h2 style={{ marginBottom: '23px' }}>Title</h2>
    <div style={{ display: 'grid', gap: '19px' }}>
      {/* ... */}
    </div>
  </div>
</section>

// ✅ Use design system spacing
<section className="py-12 md:py-20">
  <div className="max-w-5xl mx-auto px-4 sm:px-6">
    <h2 className="mb-8">Title</h2>
    <div className="grid gap-6">
      {/* ... */}
    </div>
  </div>
</section>
```

---

## Anti-Patterns

### 1. ❌ Nested Buttons

**Problem**: Buttons inside buttons break semantics and accessibility

```tsx
// ❌ BAD - Nested buttons
<Button onClick={handleCard}>
  <div>
    <h3>Card Title</h3>
    <Button onClick={handleAction}>Action</Button>  {/* Nested! */}
  </div>
</Button>

// ✅ GOOD - Separate click handlers
<Card variant="interactive" asChild>
  <Link href="/card-destination">
    <CardHeader>
      <CardTitle>Card Title</CardTitle>
    </CardHeader>
    <CardFooter>
      <Button onClick={(e) => {
        e.preventDefault();  // Stop card navigation
        handleAction();
      }}>
        Action
      </Button>
    </CardFooter>
  </Link>
</Card>
```

---

### 2. ❌ Overusing z-index

**Problem**: Manual z-index creates stacking context issues

```tsx
// ❌ BAD - Random z-index values
<div style={{ zIndex: 9999 }}>Modal</div>
<div style={{ zIndex: 10000 }}>Tooltip on modal</div>
<div style={{ zIndex: 999999 }}>Really important thing</div>

// ✅ GOOD - Use design system z-index scale
import { zIndex } from '@/config/design-tokens/spacing';

<div style={{ zIndex: zIndex.modal }}>Modal</div>        // 500
<div style={{ zIndex: zIndex.tooltip }}>Tooltip</div>     // 700
<div style={{ zIndex: zIndex.notification }}>Toast</div>  // 800
```

---

### 3. ❌ Hardcoded Colors

**Problem**: Bypasses design system, breaks dark mode

```tsx
// ❌ BAD - Hardcoded colors
<div style={{ color: '#FFFFFF', backgroundColor: '#000000' }}>
  Text
</div>

// ✅ GOOD - Use design tokens
<div className="text-foreground bg-background">
  Text
</div>

// ✅ Or use CSS variables
<div style={{
  color: 'hsl(var(--foreground))',
  backgroundColor: 'hsl(var(--background))',
}}>
  Text
</div>
```

---

### 4. ❌ Inline Styles for Spacing

**Problem**: Inconsistent spacing, hard to maintain

```tsx
// ❌ BAD - Magic number spacing
<div style={{ marginBottom: '17px' }}>
  <h2 style={{ marginBottom: '23px' }}>Title</h2>
  <p style={{ marginBottom: '11px' }}>Text</p>
</div>

// ✅ GOOD - Design system spacing
<div className="space-y-4">
  <h2 className="mb-6">Title</h2>
  <p className="mb-3">Text</p>
</div>
```

---

### 5. ❌ Creating New Variants Instead of Composing

**Problem**: Component variant explosion

```tsx
// ❌ BAD - Too many variants
<Button variant="primaryLargeWithIconRounded">...</Button>
<Button variant="secondarySmallWithShadow">...</Button>
<Button variant="ghostMediumNoBorder">...</Button>

// ✅ GOOD - Compose with className
<Button variant="primary" size="lg" className="rounded-full">
  <Icon className="mr-2" />
  Label
</Button>

<Button variant="secondary" size="sm" className="shadow-lg">
  Label
</Button>

<Button variant="ghost" size="md">
  Label
</Button>
```

---

### 6. ❌ Not Using Semantic HTML

**Problem**: Poor accessibility, SEO

```tsx
// ❌ BAD - Div soup
<div onClick={handleClick} className="clickable">
  <div className="title">Heading</div>
  <div className="text">Description</div>
</div>

// ✅ GOOD - Semantic HTML
<Card asChild>
  <article>
    <CardHeader>
      <CardTitle as="h2">Heading</CardTitle>
      <CardDescription as="p">Description</CardDescription>
    </CardHeader>
  </article>
</Card>
```

---

## Accessibility Guidelines

### Keyboard Navigation

**✅ All interactive elements must be keyboard accessible**

```tsx
// ✅ GOOD - Native button (keyboard accessible by default)
<Button onClick={handleClick}>Action</Button>

// ❌ BAD - Div with onClick (not keyboard accessible)
<div onClick={handleClick}>Action</div>

// ✅ OK - Div with keyboard handler (but use button instead)
<div
  role="button"
  tabIndex={0}
  onClick={handleClick}
  onKeyDown={(e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      handleClick();
    }
  }}
>
  Action
</div>
```

### Screen Reader Support

**✅ Provide labels for all interactive elements**

```tsx
// ✅ GOOD - Icon button with label
<Button variant="ghost" size="icon" aria-label="Close dialog">
  <X className="h-4 w-4" />
</Button>

// ✅ GOOD - Image with alt text
<img src="/logo.png" alt="Buffalo Projects logo" />

// ✅ GOOD - Form input with label
<Label htmlFor="email">Email address</Label>
<Input id="email" type="email" />

// ❌ BAD - No alt text
<img src="/logo.png" />

// ❌ BAD - No aria-label on icon button
<Button variant="ghost" size="icon">
  <X className="h-4 w-4" />
</Button>
```

### Focus Management

**✅ Visible focus indicators**

```tsx
// ✅ All components use focus-visible:ring-2
// This is built into the design system

// ✅ Manual focus management (modals, dialogs)
const dialogRef = useRef<HTMLDivElement>(null);

useEffect(() => {
  if (isOpen) {
    dialogRef.current?.focus();
  }
}, [isOpen]);

<Dialog>
  <DialogContent ref={dialogRef} tabIndex={-1}>
    {/* Content */}
  </DialogContent>
</Dialog>;
```

### Color Contrast

**✅ WCAG 2.1 AA minimum (4.5:1 for text)**

```tsx
// ✅ GOOD - High contrast text
<p className="text-foreground">  {/* Near white on black */}
  Primary text
</p>

<p className="text-muted-foreground">  {/* Gray on black - 4.5:1 */}
  Secondary text
</p>

// ⚠️ WARNING - Low contrast (use sparingly)
<p className="text-white/40">  {/* Low contrast - use for disabled only */}
  Disabled text
</p>
```

---

## Performance Best Practices

### 1. Lazy Load Heavy Components

```tsx
// ✅ GOOD - Lazy load workspace editor (large component)
const WorkspaceEditor = dynamic(
  () => import("@/components/workspace/WorkspaceEditor"),
  { loading: () => <LoadingSpinner /> },
);

// ✅ GOOD - Lazy load modals (not needed on initial render)
const ShareDialog = dynamic(() => import("@/components/workspace/ShareDialog"));
```

---

### 2. Memoize Expensive Calculations

```tsx
// ✅ GOOD - Memoize filtered list
const filteredProjects = useMemo(() => {
  return projects.filter((p) => p.stage === selectedStage);
}, [projects, selectedStage]);

// ❌ BAD - Recalculates on every render
const filteredProjects = projects.filter((p) => p.stage === selectedStage);
```

---

### 3. Use Appropriate Image Formats

```tsx
// ✅ GOOD - Next.js Image with optimization
import Image from 'next/image';

<Image
  src="/hero.jpg"
  alt="Hero image"
  width={1200}
  height={600}
  priority  // For above-the-fold images
/>

// ❌ BAD - Regular img tag (no optimization)
<img src="/hero.jpg" alt="Hero image" />
```

---

### 4. Limit Animation Scope

```tsx
// ✅ GOOD - Animate only what needs to animate
<motion.div
  whileHover={{ y: -2 }}  // Only transform (GPU-accelerated)
>
  <Card>...</Card>
</motion.div>

// ❌ BAD - Animate expensive properties
<motion.div
  whileHover={{ boxShadow: '0 20px 40px rgba(0,0,0,0.3)' }}  // Causes repaint
>
  <Card>...</Card>
</motion.div>

// ✅ BETTER - Use CSS for shadows
<motion.div
  whileHover={{ y: -2 }}
  className="transition-shadow hover:shadow-xl"
>
  <Card>...</Card>
</motion.div>
```

---

## Quick Reference Decision Tables

### Button Variant Selection

| Use Case                   | Variant       | Example                       |
| -------------------------- | ------------- | ----------------------------- |
| Primary CTA (one per page) | `primary`     | "Save Project", "Get Started" |
| Secondary action           | `secondary`   | "Cancel", "Back"              |
| Tertiary action            | `ghost`       | "Edit", "Share", "Options"    |
| Destructive action         | `destructive` | "Delete", "Remove"            |
| Positive confirmation      | `success`     | "Approve", "Confirm"          |
| Border only                | `outline`     | "Learn More", "View Details"  |
| Text-only link             | `link`        | "Show more", "Expand"         |

### Card Variant Selection

| Use Case                | Variant       | Example                         |
| ----------------------- | ------------- | ------------------------------- |
| Clickable card          | `interactive` | Project cards, resource cards   |
| Featured content        | `elevated`    | Pricing cards, hero cards       |
| Standard content        | `default`     | Forms, content blocks           |
| Subtle container        | `minimal`     | Nested cards, secondary content |
| Transparent until hover | `ghost`       | Optional sections               |
| Border only             | `outline`     | Empty states, placeholders      |

### Input Type Selection

| Data Type                      | Component                   | Example                     |
| ------------------------------ | --------------------------- | --------------------------- |
| Single line text               | `<Input />`                 | Name, email, URL            |
| Multi-line text                | `<Textarea />`              | Description, bio, feedback  |
| Email                          | `<Input type="email" />`    | Email address               |
| Password                       | `<Input type="password" />` | Password, API key           |
| Number                         | `<Input type="number" />`   | Age, quantity               |
| Boolean toggle                 | `<Switch />`                | Settings, feature flags     |
| Boolean agreement              | `<Checkbox />`              | Terms agreement, consent    |
| Single selection (< 5 options) | `<RadioGroup />`            | Size, priority              |
| Single selection (> 5 options) | `<Select />`                | Country, category           |
| Multiple selections            | `<Checkbox />` (multiple)   | Tags, features, permissions |

---

## Component Combination Patterns

### Pattern 1: Form Layout

```tsx
<Card>
  <CardHeader>
    <CardTitle>Create Project</CardTitle>
    <CardDescription>Fill in the details below</CardDescription>
  </CardHeader>
  <CardContent>
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name">Project Name</Label>
        <Input id="name" placeholder="My Awesome Project" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea id="description" rows={4} />
      </div>
    </form>
  </CardContent>
  <CardFooter className="flex justify-end gap-3">
    <Button variant="ghost" type="button">
      Cancel
    </Button>
    <Button variant="primary" type="submit">
      Create
    </Button>
  </CardFooter>
</Card>
```

### Pattern 2: Data Grid

```tsx
<div className="space-y-4">
  <div className="flex items-center justify-between">
    <Input
      prefix={<Search className="h-4 w-4" />}
      placeholder="Search projects..."
      className="max-w-sm"
    />
    <Button variant="primary">
      <Plus className="h-4 w-4 mr-2" />
      New Project
    </Button>
  </div>
  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
    {projects.map((project) => (
      <Card key={project.id} variant="interactive" asChild>
        <Link href={`/projects/${project.id}`}>
          <CardHeader>
            <CardTitle>{project.name}</CardTitle>
            <CardDescription>{project.description}</CardDescription>
          </CardHeader>
          <CardFooter>
            <Badge>{project.stage}</Badge>
          </CardFooter>
        </Link>
      </Card>
    ))}
  </div>
</div>
```

### Pattern 3: Modal Dialog

```tsx
<Dialog open={isOpen} onOpenChange={setIsOpen}>
  <DialogContent as={motion.div} variants={variants.slideUp}>
    <DialogHeader>
      <DialogTitle>Confirm Action</DialogTitle>
      <DialogDescription>This action cannot be undone.</DialogDescription>
    </DialogHeader>
    <DialogFooter className="flex gap-3">
      <Button variant="ghost" onClick={() => setIsOpen(false)}>
        Cancel
      </Button>
      <Button variant="destructive" onClick={handleConfirm}>
        Delete
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
```

---

## Related Documentation

- **COMPONENT_TAXONOMY.md** - Complete component reference with props and variants
- **NAVIGATION_STANDARDIZATION.md** - Navigation component patterns
- **DESIGN_TOKEN_CONSOLIDATION_PLAN.md** - Design token usage
- **PHASE3_HIGH_PRIORITY_COMPLETE.md** - Visual consistency guidelines

---

**Document Created By**: Claude Code
**Last Updated**: November 6, 2025
**Next Review**: Monthly or when adding new components

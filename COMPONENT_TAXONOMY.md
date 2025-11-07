# Buffalo Projects - Complete Component Taxonomy & Mapping

**Last Updated**: November 6, 2025
**Status**: Active Documentation
**Purpose**: Comprehensive map of all 76+ components with variants, props, usage patterns, and topology

---

## Table of Contents

1. [Core UI Components (19)](#core-ui-components)
2. [Motion/Animation Components (17)](#motion-animation-components)
3. [Workspace Components (24)](#workspace-components)
4. [Navigation Components (7)](#navigation-components)
5. [Buffalo Custom Components (8)](#buffalo-custom-components)
6. [Layout & Structure (4)](#layout-structure-components)
7. [Component Usage Patterns](#component-usage-patterns)
8. [Import Paths Reference](#import-paths-reference)

---

## Core UI Components (19)

**Location**: `src/components/ui/`
**Import**: `@/components/ui/{component}` or `@/components/unified`
**Base**: shadcn/ui with Radix UI primitives
**Styling**: CVA (Class Variance Authority) + Tailwind CSS

### 1. Button (`button.tsx`)

**Variants**: 8 total

- `default` - Standard button (same as primary)
- `primary` - Vercel blue, main CTAs
- `secondary` - Subtle background, less prominent
- `outline` - Border only, transparent background
- `ghost` - No background until hover
- `link` - Text-only, underline on hover
- `destructive` - Red, for delete/cancel actions
- `success` - Green, for positive confirmations
- `tertiary` - Additional variant

**Sizes**: 5 total

- `xs` - 28px height (h-7), text-xs
- `sm` - 32px height (h-8), text-sm
- `md` - 36px height (h-9), text-base (default)
- `lg` - 40px height (h-10), text-lg
- `xl` - 48px height (h-12), text-xl
- `icon` - Square button for icon-only (h-9 w-9)

**Props**:

```typescript
interface ButtonProps {
  variant?:
    | "default"
    | "primary"
    | "secondary"
    | "outline"
    | "ghost"
    | "link"
    | "destructive"
    | "success"
    | "tertiary";
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "icon";
  block?: boolean; // Full width
  animated?: boolean; // Enable Framer Motion (default: true)
  loading?: boolean; // Show spinner, disable button
  asChild?: boolean; // Render as child element (Slot pattern)
  disabled?: boolean;
  children: React.ReactNode;
}
```

**Motion Behavior**:

- Primary: `scale: 1.02, y: -2` on hover (lift effect)
- Secondary: `scale: 1.01, y: -1` (subtle lift)
- Tap: `scale: 0.98` (press down)
- Duration: 150ms, spring easing

**Usage Pattern**:

```tsx
// Primary CTA
<Button variant="primary" size="lg">Get Started</Button>

// Icon-only
<Button variant="ghost" size="icon" aria-label="Close">
  <X className="h-4 w-4" />
</Button>

// Loading state
<Button loading disabled>Saving...</Button>
```

**Accessibility**:

- ✅ Keyboard navigable
- ✅ Focus ring on `:focus-visible`
- ✅ Disabled state prevents interaction
- ✅ Loading state announces to screen readers

---

### 2. Card (`card.tsx`)

**Variants**: 7 total

- `default` - Standard card with `bg-elevation-1`
- `elevated` - Higher layer with shadow (`bg-elevation-2`)
- `interactive` - Hover effects, clickable card
- `minimal` - Very subtle border, nearly invisible
- `ghost` - Transparent until hover
- `outline` - Border only, no background
- `feature` - Special styling for feature highlights
- `light` - Light variant (may be deprecated)

**Sub-components**:

- `Card` - Main container
- `CardHeader` - Top section with padding
- `CardTitle` - Heading (h3 by default)
- `CardDescription` - Subtitle/description
- `CardContent` - Main content area
- `CardFooter` - Bottom section (actions, metadata)
- `FeatureCard` - Pre-composed feature card

**Props**:

```typescript
interface CardProps {
  variant?:
    | "default"
    | "elevated"
    | "interactive"
    | "minimal"
    | "ghost"
    | "outline"
    | "feature"
    | "light";
  className?: string;
  children: React.ReactNode;
  onClick?: () => void; // For interactive variant
}
```

**Padding Scale**:

- Header: `p-6`
- Content: `p-6 pt-0` (no top padding)
- Footer: `p-6 pt-0`

**Usage Pattern**:

```tsx
// Standard card
<Card variant="default">
  <CardHeader>
    <CardTitle>Project Dashboard</CardTitle>
    <CardDescription>Overview of your active projects</CardDescription>
  </CardHeader>
  <CardContent>
    {/* Content */}
  </CardContent>
</Card>

// Interactive project card
<Card variant="interactive" onClick={handleClick}>
  <CardHeader>
    <CardTitle>{project.name}</CardTitle>
  </CardHeader>
</Card>
```

---

### 3. Input (`input.tsx`)

**Sizes**: 4 total

- `sm` - Compact input
- `md` - Default size
- `lg` - Large input
- `xl` - Extra large input

**Special Features**:

- Prefix/Suffix support (icons, text)
- Error state styling
- Password visibility toggle (built-in)

**Props**:

```typescript
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  inputSize?: "sm" | "md" | "lg" | "xl";
  error?: string; // Error message, triggers error styling
  prefix?: React.ReactNode; // Icon/text before input
  suffix?: React.ReactNode; // Icon/text after input
}
```

**States**:

- Default: `border-white/[0.08]`
- Hover: `border-white/[0.12]`, `bg-white/[0.04]`
- Focus: `border-primary/50`, `ring-2 ring-primary/40`
- Error: `border-destructive/50`, `ring-2 ring-destructive/40`
- Disabled: `opacity-50`, `cursor-not-allowed`

**Border Radius**: `rounded-2xl` ⚠️ **Very rounded - consider aligning with design system (rounded-md/lg)**

**Usage Pattern**:

```tsx
// Basic input
<Input
  type="email"
  placeholder="you@example.com"
  inputSize="md"
/>

// With prefix icon
<Input
  type="text"
  placeholder="Search..."
  prefix={<Search className="h-4 w-4" />}
/>

// Error state
<Input
  type="password"
  placeholder="Password"
  error="Password must be at least 8 characters"
/>
```

---

### 4. Badge (`badge.tsx`)

**Variants**: 4 total

- `default` - Primary background
- `secondary` - Muted background
- `destructive` - Red background
- `outline` - Border only

**Usage**: Status indicators, tags, labels

**Props**:

```typescript
interface BadgeProps {
  variant?: "default" | "secondary" | "destructive" | "outline";
  className?: string;
  children: React.ReactNode;
}
```

**Usage Pattern**:

```tsx
<Badge variant="default">New</Badge>
<Badge variant="secondary">Draft</Badge>
<Badge variant="destructive">Failed</Badge>
<Badge variant="outline">Buffalo</Badge>
```

---

### 5. Dialog (`dialog.tsx`)

**Sub-components**:

- `Dialog` - Root container
- `DialogTrigger` - Button to open
- `DialogContent` - Modal content
- `DialogHeader` - Top section
- `DialogTitle` - Heading
- `DialogDescription` - Subtitle
- `DialogFooter` - Action buttons
- `DialogClose` - Close button

**Features**:

- Focus trap (keyboard nav stays in dialog)
- Backdrop click to close
- ESC to close
- Portal rendering
- Scroll lock on body

**Motion**:

- Backdrop: `opacity 0 → 1` (200ms)
- Content: `opacity 0, scale 0.95 → 1, 1` (350ms)

**Usage Pattern**:

```tsx
<Dialog>
  <DialogTrigger asChild>
    <Button>Open Settings</Button>
  </DialogTrigger>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Settings</DialogTitle>
      <DialogDescription>Manage your account settings</DialogDescription>
    </DialogHeader>
    {/* Content */}
    <DialogFooter>
      <Button variant="outline">Cancel</Button>
      <Button variant="primary">Save</Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
```

---

### 6. Sheet (`sheet.tsx`)

**Sides**: 4 directions

- `top` - Slide from top
- `bottom` - Slide from bottom
- `left` - Slide from left
- `right` - Slide from right (default, used for mobile menu)

**Sub-components**:

- `Sheet` - Root
- `SheetTrigger` - Open trigger
- `SheetContent` - Drawer content
- `SheetHeader` - Top section
- `SheetTitle` - Heading
- `SheetDescription` - Subtitle
- `SheetFooter` - Bottom actions
- `SheetClose` - Close button

**Usage**: Mobile navigation, side panels, filters

**Motion**:

- Content slides in from `side` direction
- Duration: 300ms
- Easing: `ease-out`

---

### 7. Dropdown Menu (`dropdown-menu.tsx`)

**Sub-components**:

- `DropdownMenu` - Root
- `DropdownMenuTrigger` - Button
- `DropdownMenuContent` - Popover content
- `DropdownMenuItem` - Individual item
- `DropdownMenuCheckboxItem` - With checkbox
- `DropdownMenuRadioItem` - Radio selection
- `DropdownMenuLabel` - Section label
- `DropdownMenuSeparator` - Divider
- `DropdownMenuShortcut` - Keyboard shortcut display
- `DropdownMenuSub` - Nested submenu
- `DropdownMenuGroup` - Logical grouping

**Keyboard Navigation**:

- Arrow keys to navigate
- Enter to select
- ESC to close
- Tab to exit

**Usage Pattern**:

```tsx
<DropdownMenu>
  <DropdownMenuTrigger asChild>
    <Button variant="ghost" size="icon">
      <MoreVertical className="h-4 w-4" />
    </Button>
  </DropdownMenuTrigger>
  <DropdownMenuContent align="end">
    <DropdownMenuItem>Edit</DropdownMenuItem>
    <DropdownMenuItem>Duplicate</DropdownMenuItem>
    <DropdownMenuSeparator />
    <DropdownMenuItem className="text-destructive">Delete</DropdownMenuItem>
  </DropdownMenuContent>
</DropdownMenu>
```

---

### 8-19. Additional Core UI Components

**8. Alert** (`alert.tsx`) - Notification banners with variants
**9. Avatar** (`avatar.tsx`) - User profile images with fallback
**10. Form** (`form.tsx`) - React Hook Form + Zod integration
**11. Label** (`label.tsx`) - Form labels with accessibility
**12. Progress** (`progress.tsx`) - Progress bars
**13. Scroll Area** (`scroll-area.tsx`) - Custom styled scrollbars
**14. Select** (`select.tsx`) - Dropdown select with search
**15. Separator** (`separator.tsx`) - Horizontal/vertical dividers
**16. Skeleton** (`Skeleton.tsx`) - Loading placeholders
**17. Sonner** (`sonner.tsx`) - Toast notifications
**18. Switch** (`switch.tsx`) - Toggle switches
**19. Tabs** (`tabs.tsx`) - Tab navigation
**20. Textarea** (`textarea.tsx`) - Multi-line text input

---

## Motion/Animation Components (17)

**Location**: `src/components/motion/`
**Import**: `@/components/motion/{component}` or `@/components/unified`
**Base**: Framer Motion with reduced-motion support

### Motion Philosophy

- **Duration**: 150-250ms (fast, Vercel-style)
- **Easing**: `ease-out` for most, spring for special effects
- **Reduced Motion**: All components respect `prefers-reduced-motion: reduce`
- **Performance**: Use `will-change: transform` sparingly, GPU-accelerated transforms

### Core Motion Components

**1. MotionProvider** (`MotionProvider.tsx`)

- Context provider for motion preferences
- Detects `prefers-reduced-motion` setting
- Wrap app root with this component

**2. AnimatedPage** (`AnimatedPage.tsx`)

- Page-level transitions
- Fade in + slide up effect
- Wraps page content

**3. FadeIn** (`FadeIn.tsx`)

- Simple opacity fade
- Duration: 400ms
- Usage: Content reveal on mount

**4. ScaleIn** (`ScaleIn.tsx`)

- Scale from 0.95 → 1
- Usage: Modal/dialog entrance

**5. SlideIn** (`SlideIn.tsx`)

- Directional slide animation
- Directions: `top`, `bottom`, `left`, `right`
- Usage: Drawers, toasts, side panels

**6. StaggerContainer** + **StaggerItem** (`StaggerContainer.tsx`)

- Sequential animations for lists/grids
- Delay between items: 80ms (0.08s)
- Creates cascading effect

**Usage Pattern**:

```tsx
<StaggerContainer>
  {projects.map((project) => (
    <StaggerItem key={project.id}>
      <ProjectCard {...project} />
    </StaggerItem>
  ))}
</StaggerContainer>
```

**7. AnimatedCard** (`AnimatedCard.tsx`)

- Card with hover micro-interactions
- Hover: `y: -4px`, scale: `1.01`
- Tap: scale: `0.98`

### Enhanced Motion Components

**8. ProgressRing** + **ProgressRingMini** (`ProgressRing.tsx`)

- Circular progress indicators
- Animates SVG `stroke-dashoffset`
- Supports percentage completion

**9. MorphIcon** (`MorphIcon.tsx`)

- Icon transformation animations
- Sub-components:
  - `IconTransition` - Generic icon morph
  - `CheckmarkMorph` - Checkmark animation
- Usage: State change indicators

**10. PulseGlow** (`PulseGlow.tsx`)

- Pulsing effect components
- Variants:
  - `PulseGlow` - Glow effect
  - `PulseBorder` - Border pulse
  - `PulseScale` - Scale pulse
  - `PulseOpacity` - Opacity pulse
- Usage: Attention, loading states

### OpenAI/Vercel-Inspired Components

**11. PageTransition** + **SubPageTransition** (`PageTransition.tsx`)

- Full-page navigation transitions
- Blur + scale effect
- Duration: 500ms

**12. MagneticButton** (`MagneticButton.tsx`)

- Button that follows cursor
- Magnetic pull effect on hover
- Usage: Premium CTAs

**13. GradientBlur** + **HeroGradients** (`GradientBlur.tsx`)

- Animated gradient backgrounds
- Blur + position animation
- Usage: Hero sections, feature highlights

**14. RevealText** + **RevealHeading** (`RevealText.tsx`)

- Text animation on mount
- Letter-by-letter or word-by-word reveal
- Usage: Headlines, hero text

**15. ScrollReveal** + **ScrollRevealList** + **ScrollRevealItem** (`ScrollReveal.tsx`)

- Scroll-triggered animations
- Intersection Observer-based
- Threshold: 10% visible
- Usage: Content sections that animate in on scroll

**16. FloatingCard** + **FloatingElement** (`FloatingCard.tsx`)

- Floating/hovering effects
- Subtle up-down animation
- Usage: Interactive cards, call-outs

---

## Workspace Components (24)

**Location**: `src/components/workspace/`
**Purpose**: Project workspace tools and editors

### Primary Workspace Components

**1. WorkspaceEditor** (`WorkspaceEditor.tsx`)

- Main container for entire workspace
- Tab navigation for tools
- Code-split lazy loading
- Auto-save integration (10s debounce)

**2. WorkspaceTabs** (`WorkspaceTabs.tsx`)

- Tab navigation UI
- Tabs: Overview, Canvas, Journal, Documents, Pivots, Versions, Share
- Active state management

**3. WorkspaceSidebar** (`WorkspaceSidebar.tsx`)

- Left navigation panel
- Collapsible on mobile
- Quick links to workspace sections

**4. WorkspaceOverview** (`WorkspaceOverview.tsx`)

- Dashboard view of project
- Summary stats, completion metrics
- Quick actions

**5. WorkspaceSharePanel** (`WorkspaceSharePanel.tsx`)

- Publishing controls
- Public/private toggle
- Slug generation
- Publish gate checklist

**6. WorkspaceProgress** (implied, may be in another file)

- Completion tracking
- Progress visualization

**7. WorkspaceErrorBoundary** (`WorkspaceErrorBoundary.tsx`)

- Error handling for workspace
- Graceful error recovery
- Prevents full app crash

### Business Model Canvas Components

**CANONICAL VERSION**: `BusinessModelCanvasRefactored.tsx` ✅ (569 lines, actively used)

**DEPRECATED VERSIONS** ⚠️:

- `BusinessModelCanvas.tsx` (494 lines) - Original
- `BusinessModelCanvas.v2.tsx` (494 lines) - Version 2
- `BusinessModelCanvas.backup.tsx` (203 lines) - Backup
- `BusinessModelCanvasGrid.tsx` (558 lines) - Grid variant

**Action Required**: Delete deprecated versions after confirming refactored version works

**BusinessModelCanvasRefactored Features**:

- 9-field interactive canvas
- CSS Grid layout (responsive)
- Field-level AI suggestions (Gemini)
- Evidence attachment per field
- Expandable/collapsible fields
- Progress tracking
- Mobile-optimized layout
- Help dialog with examples

**Fields**:

1. Key Partners (left column)
2. Key Activities (left column)
3. Key Resources (left column)
4. Value Propositions (center, hero)
5. Customer Relationships (right column)
6. Channels (right column)
7. Customer Segments (right column)
8. Cost Structure (bottom left)
9. Revenue Streams (bottom right)

**Grid Layout** (desktop):

```
┌─────────────┬─────────────┬─────────────┐
│   Partners  │             │ Relationships│
│             │    Value    │             │
│  Activities │ Propositions│  Channels   │
│             │             │             │
│  Resources  │             │  Segments   │
├─────────────┴──────────┬──┴─────────────┤
│   Cost Structure       │ Revenue Streams│
└────────────────────────┴────────────────┘
```

**10. CanvasField** (`CanvasField.tsx`)

- Individual BMC field component
- Rich text editing
- AI suggestion button
- Evidence attachments
- Character count
- Help text/examples

### Other Workspace Tools

**11. ProjectJournal** (`ProjectJournal.tsx`)

- Timestamped journal entries
- Markdown support
- Entry management (add, edit, delete)

**12. DocumentManager** (`DocumentManager.tsx`)

- File uploads to Firebase Storage
- Document organization
- Preview support
- Delete functionality

**13. PivotTimeline** (`PivotTimeline.tsx`)

- Visual pivot tracking
- Timeline display
- Magnitude indicators (minor, major, complete)
- Pivot notes and AI analysis

**14. VersionHistory** (implied)

- Snapshot management
- Version comparison
- Restore capability

**15. ShareDialog** (`ShareDialog.tsx`)

- Quick share modal
- Copy link functionality
- Social sharing options

---

## Navigation Components (7)

**Location**: `src/components/navigation/`

### Active Navigation Components

**1. PlatformNav** (`PlatformNav.tsx`) - **PRIMARY NAVIGATION** ✅

- Global header navigation
- Logo + nav links + CTAs + user menu
- Responsive: Desktop horizontal → Mobile sheet drawer
- Glass effect: `bg-black/95 backdrop-blur-md`
- Sticky: `position: sticky; top: 0; z-index: 50`

**Nav Links**:

- Gallery (public projects)
- Resources (Buffalo ecosystem)
- About
- My Work (authenticated)
- Groups (authenticated, role-based)

**CTAs**:

- "Sign In" (unauthenticated)
- "New workspace" (authenticated)
- User menu dropdown (authenticated)

**Mobile Behavior**:

- Hamburger menu → Sheet from right
- Stacked nav links
- CTAs at bottom of sheet

**2. PlatformNavNext** (`PlatformNavNext.tsx`)

- Updated variant of PlatformNav
- **Usage unclear** - document when to use vs PlatformNav

**CONSOLIDATION NEEDED**: Clarify difference and usage patterns

### Deprecated/Unclear Navigation

**3. MinimalNav** (location unclear)

- Simplified header
- Logo + minimal links
- **Usage**: Unknown, may be unused

**4. AppHeader** (`src/components/common/AppHeader.tsx`)

- Likely deprecated in favor of PlatformNav
- **Action**: Verify usage and remove if unused

**5. WorkspaceSidebar** (`src/components/workspace/WorkspaceSidebar.tsx`)

- Workspace-specific nav (not global)
- Categorized under workspace components

**6. Breadcrumbs** (component exists but usage unclear)

- Hierarchical navigation
- **Status**: Component exists but not widely used
- **Action**: Implement in workspace routes

**7. User Menu** (`src/components/common/UserMenu.tsx`)

- Avatar + dropdown menu
- Profile, Settings, Sign out
- Part of PlatformNav

---

## Buffalo Custom Components (8)

**Location**: `src/components/buffalo/`
**Purpose**: Custom pattern components built on shadcn primitives

**1. StatCard** (`stat-card.tsx`)

- Metric display card
- Label, value, change indicator, icon
- Trend visualization (↑↓)

**Props**:

```typescript
interface StatCardProps {
  label: string;
  value: string | number;
  change?: {
    value: number; // Percentage change
    trend: "up" | "down";
  };
  icon?: React.ReactNode;
}
```

**Usage**:

```tsx
<StatCard
  label="Total Projects"
  value="127"
  change={{ value: 12, trend: "up" }}
  icon={<Folder />}
/>
```

**2. EmptyState** (`empty-state.tsx`)

- Empty state UI pattern
- Icon, title, description, actions

**Props**:

```typescript
interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
}
```

**Usage**:

```tsx
<EmptyState
  icon={<Folder />}
  title="No projects yet"
  description="Get started by creating your first project."
  action={{
    label: "Create Project",
    onClick: handleCreate,
  }}
  secondaryAction={{
    label: "Learn More",
    onClick: handleLearnMore,
  }}
/>
```

**3-8. Additional Buffalo Components** (may exist):

- Check `src/components/buffalo/` for complete list

---

## Layout & Structure Components (4)

**1. Container** (`src/components/layout/Container.tsx` - if exists)

- Max-width content wrapper
- Responsive padding
- Pattern: `max-w-6xl mx-auto px-4 sm:px-6 lg:px-8`

**2. Stack** (implied)

- Vertical spacing utility
- Consistent gap between children

**3. Section** (implied)

- Page section with consistent padding
- Pattern: `py-12 sm:py-16 lg:py-24`

**4. Grid** (not a component, but pattern)

- Responsive grid layouts
- Pattern: `grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6`

---

## Component Usage Patterns

### Button Hierarchy Rules

**Rule**: Maximum ONE primary button per section/screen

**✅ Correct**:

```tsx
<section>
  <Button variant="primary">Create Project</Button>
  <Button variant="secondary">Learn More</Button>
  <Button variant="outline">View Docs</Button>
</section>
```

**❌ Incorrect**:

```tsx
<section>
  <Button variant="primary">Create Project</Button>
  <Button variant="primary">Import Project</Button> {/* Competing CTAs */}
</section>
```

### Card Selection Guide

**When to use each variant**:

- **default**: Standard content cards, project cards
- **elevated**: Important content, featured items
- **interactive**: Clickable cards (project list, selection)
- **minimal**: Background cards, secondary content
- **ghost**: Subtle containers, hover-reveal content
- **outline**: Bordered cards, form sections
- **feature**: Hero features, marketing highlights

### Input Patterns

**Always include**:

- Label (for accessibility)
- Placeholder (for UX guidance)
- Error message space (for validation feedback)

**Pattern**:

```tsx
<div className="space-y-2">
  <Label htmlFor="email">Email</Label>
  <Input
    id="email"
    type="email"
    placeholder="you@buffaloprojects.com"
    error={errors.email?.message}
  />
</div>
```

### Form Composition

**Use React Hook Form + Zod**:

```tsx
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

function SignInForm() {
  const form = useForm({
    resolver: zodResolver(schema),
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input type="email" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {/* ... */}
      </form>
    </Form>
  );
}
```

---

## Import Paths Reference

### Unified Design System (Recommended)

```typescript
// Import from unified barrel export
import {
  Button,
  Card,
  Input,
  Badge,
  StatCard,
  EmptyState,
  RevealText,
  ScrollReveal,
} from "@/components/unified";
```

**Available from `@/components/unified`**:

- All core UI components (Button, Card, Input, Badge, Label)
- Buffalo custom components (StatCard, EmptyState)
- Select motion components (HeroGradients, RevealText, ScrollReveal, FloatingCard, SlideIn)
- Animation tokens (ANIMATIONS)

### Direct Imports (Alternative)

```typescript
// Core UI
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

// Motion
import { AnimatedPage } from "@/components/motion/AnimatedPage";
import {
  StaggerContainer,
  StaggerItem,
} from "@/components/motion/StaggerContainer";

// Workspace
import { WorkspaceEditor } from "@/components/workspace/WorkspaceEditor";
import { CanvasField } from "@/components/workspace/CanvasField";

// Navigation
import { PlatformNav } from "@/components/navigation/PlatformNav";

// Buffalo
import { StatCard } from "@/components/buffalo/stat-card";
import { EmptyState } from "@/components/buffalo/empty-state";
```

---

## Consolidation Status

### ✅ Completed

- Design System Showcase Page (confirmed working)
- Unified component export system (barrel export functional)

### ⚠️ In Progress

- Component mapping documentation (this file)
- BMC component consolidation

### 🚨 Action Required

**1. Business Model Canvas Consolidation**

- **Keep**: `BusinessModelCanvasRefactored.tsx` (canonical, 569 lines)
- **Delete**:
  - `BusinessModelCanvas.tsx` (494 lines)
  - `BusinessModelCanvas.v2.tsx` (494 lines)
  - `BusinessModelCanvas.backup.tsx` (203 lines)
  - `BusinessModelCanvasGrid.tsx` (558 lines)
- **Update**: Test file to import from refactored version

**2. Navigation Component Standardization**

- **Clarify**: PlatformNav vs PlatformNavNext usage
- **Document**: When to use which navigation component
- **Remove**: AppHeader if deprecated
- **Implement**: Breadcrumbs in workspace routes

**3. Input Border Radius Alignment**

- **Current**: `rounded-2xl` (32px - very rounded)
- **Design System**: `rounded-md` (8px) or `rounded-lg` (12px)
- **Action**: Align inputs with button/card radii

**4. Design Token Consolidation**

- **Merge**: `src/config/design-tokens.ts` + `src/config/design-tokens/` directory
- **Establish**: Single source of truth for tokens
- **Sync**: Tailwind config with token system

---

## Component Count Summary

| Category              | Count   | Status                 |
| --------------------- | ------- | ---------------------- |
| Core UI Components    | 20      | ✅ Stable              |
| Motion Components     | 17      | ✅ Excellent           |
| Workspace Components  | 24      | ⚠️ Needs consolidation |
| Navigation Components | 7       | ⚠️ Needs clarification |
| Buffalo Custom        | 2+      | ✅ Good                |
| Layout/Structure      | 4       | ✅ Good                |
| **TOTAL**             | **74+** | **80% Ready**          |

---

## Next Steps

1. ✅ **Complete component mapping** (this document)
2. 🔄 **Consolidate BMC components** (remove 4 variants)
3. 📝 **Document navigation patterns** (PlatformNav usage)
4. 🎨 **Align input styling** (border radius)
5. 🔧 **Merge design tokens** (single source of truth)
6. 📖 **Create usage guidelines** (when to use each component)
7. ✨ **Implement consistent spacing** (enforce stack utilities)
8. 🎬 **Add missing animations** (wrap all routes)

---

**Document Maintained By**: Claude Code
**Last Review**: November 6, 2025
**Next Review**: Before v1.0 launch

# Buffalo Projects Design System v2

## "Effortless Premium"

> **The UI disappears. The project shines.**

---

## Table of Contents

1. [Design Philosophy](#1-design-philosophy)
2. [Visual Design System](#2-visual-design-system)
3. [Information Architecture](#3-information-architecture)
4. [Component Specifications](#4-component-specifications)
5. [Screen Specifications](#5-screen-specifications)
6. [Motion & Animation](#6-motion--animation)
7. [Patterns & States](#7-patterns--states)
8. [Implementation Guide](#8-implementation-guide)
9. [Migration Plan](#9-migration-plan)

---

## 1. Design Philosophy

### 1.1 The Core Insight

Buffalo Projects is not a dashboard. It's not a SaaS tool. It's a **transformation engine**.

```
INPUT                              OUTPUT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

github.com/user/repo        →     buffalo.page/project
(raw, technical)                  (polished, professional)
```

**The product is the PUBLIC PAGE, not the interface.**

### 1.2 The One-Line Brief

> **"Buffalo makes your project look like you hired a designer. In 2 minutes. For free."**

Every design decision must serve this line.

### 1.3 Design Principles

| Principle | Description | Example |
|-----------|-------------|---------|
| **Invisible Tool** | The app should feel like it's not there | No learning curve, paste → tweak → share |
| **Transformative Output** | Raw input → Professional output | GitHub repo becomes showcase page |
| **Pride Trigger** | Create "wow, this looks good" moments | Preview and publish celebrations |
| **Maximum Content, Minimum Chrome** | Every pixel is content or helping content | Delete everything else |
| **The 2-Minute Promise** | Landing to shareable link in 2 minutes | For anyone, not just power users |

### 1.4 The Aesthetic: "Museum at Night"

Buffalo is the **frame**. User's project is the **art**.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                                                                         │
│                           B U F F A L O                                 │
│                                                                         │
│    ┌─────────────────────────────────────────────────────────────┐     │
│    │                                                             │     │
│    │                    YOUR PROJECT                             │     │
│    │                    (the actual product)                     │     │
│    │                                                             │     │
│    └─────────────────────────────────────────────────────────────┘     │
│                                                                         │
│                        Dark frame, bright content                       │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

**Reference Points:**
- Apple Store at night (dark, spotlit products)
- Art gallery (neutral walls, art pops)
- Linear app (dark, precise, fast)
- Vercel dashboard (clean, developer-premium)

**Avoid:**
- Glassmorphism blur-fest
- Gradient overload
- "Startup-y" busy designs
- Light mode SaaS dashboards

---

## 2. Visual Design System

### 2.1 Color System

The color system has **three layers**, each with a specific purpose.

#### Layer 1: The Void (Backgrounds)

```
Token                  Hex        RGB                Usage
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
--bg-canvas           #000000    rgb(0, 0, 0)       Page background
--bg-surface          #0A0A0A    rgb(10, 10, 10)    Card surfaces
--bg-elevated         #141414    rgb(20, 20, 20)    Modals, dropdowns
--bg-hover            #1A1A1A    rgb(26, 26, 26)    Hover states
```

#### Layer 2: The Content (Typography)

```
Token                  Hex        RGB                Usage
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
--text-primary        #FFFFFF    rgb(255,255,255)   Headlines, important
--text-secondary      #A3A3A3    rgb(163,163,163)   Body text, descriptions
--text-tertiary       #525252    rgb(82, 82, 82)    Captions, timestamps
--text-disabled       #404040    rgb(64, 64, 64)    Disabled states
```

#### Layer 3: The Signal (Accents)

```
Token                  Hex        RGB                Usage
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
--accent-primary      #0070F3    rgb(0, 112, 243)   Buffalo Blue, CTAs
--accent-success      #10B981    rgb(16, 185, 129)  Success, published
--accent-warning      #F59E0B    rgb(245, 158, 11)  Warning, attention
--accent-error        #EF4444    rgb(239, 68, 68)   Error, destructive
```

#### Borders & Dividers

```
Token                  Value                         Usage
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
--border-default      rgba(255,255,255, 0.06)       Card borders
--border-hover        rgba(255,255,255, 0.10)       Hover state borders
--border-focus        rgba(0, 112, 243, 0.5)        Focus rings
--border-divider      rgba(255,255,255, 0.06)       Section dividers
```

#### Color Rules

1. **Maximum 2 accent colors visible at once**
2. **Color means something happened** — don't use accent colors decoratively
3. **No gradients on UI elements** — save for hero sections only
4. **No opacity variations like `/[0.03]`** — use the defined tokens

### 2.2 Typography

#### Font Family

```css
--font-sans: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
--font-mono: 'JetBrains Mono', 'Fira Code', monospace;
```

#### Type Scale

Only these sizes. If you need another size, you're doing it wrong.

```
Token              Size    Weight      Line Height   Usage
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
--text-display     32px    700 Bold    1.2           Page titles (rare)
--text-title       24px    600 Semi    1.3           Section headers
--text-heading     18px    500 Medium  1.4           Card titles
--text-body        16px    400 Regular 1.5           Default body text
--text-small       14px    400 Regular 1.5           Secondary text
--text-caption     12px    500 Medium  1.4           Labels, badges
```

#### Typography Rules

1. **Headlines in white** (`--text-primary`)
2. **Body in gray** (`--text-secondary`)
3. **Hints in dim** (`--text-tertiary`)
4. **Never use font-weight below 400**
5. **Letter-spacing: -0.02em for display/title, 0 for body**

### 2.3 Spacing

#### Base Unit

```
Base: 8px

All spacing derives from this base.
```

#### Spacing Scale

```
Token              Value    Usage
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
--space-1          4px      Icon + label gap
--space-2          8px      Compact gaps, related items
--space-3          12px     Tight padding
--space-4          16px     Standard gaps (default)
--space-5          20px     Medium padding
--space-6          24px     Comfortable gaps, card padding
--space-8          32px     Section gaps
--space-10         40px     Large section gaps
--space-12         48px     Page section gaps
--space-16         64px     Major section dividers
```

#### Layout Spacing

```
Token                    Mobile    Tablet    Desktop
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
--page-margin            16px      32px      48px
--page-max-width         100%      100%      1200px
--section-gap            32px      40px      48px
--card-padding           16px      20px      24px
--card-gap               12px      16px      16px
```

### 2.4 Border Radius

```
Token              Value    Usage
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
--radius-sm        6px      Buttons, badges, inputs
--radius-md        8px      Small cards, dropdowns
--radius-lg        12px     Cards, modals (default)
--radius-xl        16px     Large cards, hero images
--radius-full      9999px   Pills, avatars
```

### 2.5 Shadows

In dark mode, shadows are subtle. Depth comes from background color steps.

```
Token              Value                                    Usage
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
--shadow-none      none                                     Default
--shadow-sm        0 1px 2px rgba(0,0,0,0.4)                Subtle lift
--shadow-md        0 4px 12px rgba(0,0,0,0.5)               Dropdowns
--shadow-lg        0 8px 24px rgba(0,0,0,0.6)               Modals
--shadow-glow      0 0 20px rgba(0,112,243,0.3)             Focus glow
```

### 2.6 Z-Index Scale

```
Token              Value    Usage
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
--z-base           0        Default
--z-dropdown       100      Dropdowns, popovers
--z-sticky         200      Sticky headers
--z-modal          300      Modals, dialogs
--z-toast          400      Toast notifications
--z-tooltip        500      Tooltips
```

---

## 3. Information Architecture

### 3.1 Site Map

```
                              BUFFALO
                                 │
         ┌───────────────────────┼───────────────────────┐
         │                       │                       │
     MARKETING              APPLICATION              PUBLIC
    (convince)              (create)               (showcase)
         │                       │                       │
    ┌────┴────┐           ┌──────┴──────┐               │
    │         │           │             │               │
  Landing   About      Dashboard     Editor        Project Page
    /         /about      /dashboard    /edit/[code]   /p/[slug]
                              │
                        ┌─────┴─────┐
                        │           │
                     Discover    Settings
                   /dashboard    /dashboard
                   /discover     /settings
```

### 3.2 Core Screens

| Screen | Route | Purpose | Primary Action |
|--------|-------|---------|----------------|
| Landing | `/` | Convert visitor | Import / Sign up |
| Dashboard | `/dashboard` | See your work | Open project / Create new |
| Editor | `/edit/[code]` | Polish project | Publish |
| Project Page | `/p/[slug]` | Showcase work | Share / Contact |
| Discover | `/dashboard/discover` | Find inspiration | View project |
| Settings | `/dashboard/settings` | Manage account | Update preferences |

### 3.3 Navigation Model

#### Signed Out

```
┌─────────────────────────────────────────────────────────────────────┐
│  [Buffalo Logo]                                        [Sign In]    │
└─────────────────────────────────────────────────────────────────────┘
```

- Logo → Landing (`/`)
- Sign In → Auth flow

#### Signed In

```
┌─────────────────────────────────────────────────────────────────────┐
│  [Buffalo Logo]                    [Discover]  [?]  [Avatar ▾]      │
└─────────────────────────────────────────────────────────────────────┘
```

- Logo → Dashboard (`/dashboard`)
- Discover → Gallery (`/dashboard/discover`)
- ? → Help/Support
- Avatar → Dropdown (Settings, Sign out)

#### Inside Editor

```
┌─────────────────────────────────────────────────────────────────────┐
│  [← Back]   Project Name                    [Preview]  [Publish ▾]  │
└─────────────────────────────────────────────────────────────────────┘
```

- Back → Dashboard
- Preview → Full preview modal
- Publish → Publish flow

### 3.4 User Flows

#### Flow 1: First-Time User (Import)

```
Landing Page
     │
     ▼
Paste GitHub URL
     │
     ▼
[Auto-extraction happens]
     │
     ▼
Editor (pre-filled)
     │
     ▼
Review & Tweak
     │
     ▼
Click Publish
     │
     ▼
Success! Copy URL
     │
     ▼
Share anywhere
```

**Target time: 2 minutes**

#### Flow 2: Returning User

```
Dashboard
     │
     ▼
Click project card
     │
     ▼
Editor opens
     │
     ▼
Make edits (auto-saves)
     │
     ▼
Done (no save button needed)
```

#### Flow 3: Publish

```
Click "Publish"
     │
     ▼
Preview modal appears
     │
     ▼
"This is what visitors will see"
     │
     ▼
Confirm publish
     │
     ▼
Success animation
     │
     ▼
URL displayed + copy button
     │
     ▼
Share options
```

---

## 4. Component Specifications

### 4.1 The Card

The card is the fundamental surface. One style, used everywhere.

```
┌─────────────────────────────────────────┐
│                                         │
│              CARD CONTENT               │
│                                         │
└─────────────────────────────────────────┘
```

#### Specifications

```css
.card {
  background: var(--bg-surface);           /* #0A0A0A */
  border: 1px solid var(--border-default); /* rgba(255,255,255,0.06) */
  border-radius: var(--radius-lg);         /* 12px */
  padding: var(--space-6);                 /* 24px */
}

.card:hover {
  border-color: var(--border-hover);       /* rgba(255,255,255,0.10) */
  transform: translateY(-2px);
  transition: all 150ms ease-out;
}

.card:active {
  transform: translateY(0) scale(0.98);
}
```

#### Card Variants

| Variant | Padding | Use Case |
|---------|---------|----------|
| Compact | 16px | Project cards in grid |
| Default | 24px | Standard content cards |
| Spacious | 32px | Feature cards, hero cards |

### 4.2 Project Card

The most important card type. Represents user's work.

```
┌─────────────────────────────────────────┐
│                                         │
│  ┌───────────────────────────────────┐  │
│  │                                   │  │
│  │         [Cover Image]             │  │  ← 16:9 aspect ratio
│  │                                   │  │
│  └───────────────────────────────────┘  │
│                                         │
│  Acme App                          ●    │  ← Title + status dot
│  The future of widget management        │  ← One-liner (1 line, truncate)
│                                         │
│  #startup  #saas                  Edit → │  ← Tags + action
│                                         │
└─────────────────────────────────────────┘
```

#### Cover Image Logic

```typescript
if (workspace.assets?.coverImage) {
  // Show user's cover image
  return <img src={coverImage} />
} else {
  // Generate gradient from project name
  return <GeneratedGradient seed={workspace.projectName} />
}
```

#### Status Dot

```
●  var(--accent-success)   #10B981  — Published/Live
●  var(--text-tertiary)    #525252  — Draft/Private
●  var(--accent-primary)   #0070F3  — In Progress (optional)
●  var(--accent-warning)   #F59E0B  — Needs Attention (optional)
```

### 4.3 Button

#### Primary Button

```css
.button-primary {
  background: var(--accent-primary);
  color: white;
  font-weight: 500;
  padding: 10px 20px;
  border-radius: var(--radius-sm);
  border: none;

  /* Interaction */
  transition: all 150ms ease-out;
}

.button-primary:hover {
  background: #0060df; /* Slightly darker */
  transform: translateY(-1px);
}

.button-primary:active {
  transform: translateY(0) scale(0.97);
}

.button-primary:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px var(--bg-canvas), 0 0 0 4px var(--accent-primary);
}
```

#### Button Variants

| Variant | Background | Border | Text | Use Case |
|---------|------------|--------|------|----------|
| Primary | `--accent-primary` | none | white | Main CTAs |
| Secondary | `--bg-surface` | `--border-default` | `--text-primary` | Secondary actions |
| Ghost | transparent | none | `--text-secondary` | Tertiary actions |
| Danger | `--accent-error` | none | white | Destructive actions |

#### Button Sizes

| Size | Padding | Font Size | Height |
|------|---------|-----------|--------|
| Small | 6px 12px | 14px | 32px |
| Medium | 10px 20px | 14px | 40px |
| Large | 12px 24px | 16px | 48px |

### 4.4 Input

```css
.input {
  background: var(--bg-surface);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-sm);
  padding: 10px 14px;
  color: var(--text-primary);
  font-size: 16px;

  transition: all 150ms ease-out;
}

.input::placeholder {
  color: var(--text-tertiary);
}

.input:hover {
  border-color: var(--border-hover);
}

.input:focus {
  outline: none;
  border-color: var(--accent-primary);
  box-shadow: 0 0 0 3px rgba(0, 112, 243, 0.15);
}

.input:disabled {
  background: var(--bg-canvas);
  color: var(--text-disabled);
  cursor: not-allowed;
}
```

### 4.5 Navigation Bar

```
┌─────────────────────────────────────────────────────────────────────┐
│  [Logo]                                [Item]  [Item]  [Avatar ▾]   │
└─────────────────────────────────────────────────────────────────────┘
```

#### Specifications

```css
.navbar {
  height: 64px;
  padding: 0 var(--page-margin);
  background: var(--bg-canvas);
  border-bottom: 1px solid var(--border-divider);

  display: flex;
  align-items: center;
  justify-content: space-between;

  position: sticky;
  top: 0;
  z-index: var(--z-sticky);
}

.navbar-item {
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 500;
  padding: 8px 12px;
  border-radius: var(--radius-sm);

  transition: color 150ms ease-out;
}

.navbar-item:hover {
  color: var(--text-primary);
}

.navbar-item.active {
  color: var(--text-primary);
}

/* Active indicator: 2px blue line underneath */
.navbar-item.active::after {
  content: '';
  position: absolute;
  bottom: -1px;
  left: 0;
  right: 0;
  height: 2px;
  background: var(--accent-primary);
}
```

### 4.6 Modal / Dialog

```
┌─────────────────────────────────────────────────────────────────────┐
│ ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │
│ ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │
│ ░░░░░░░░░░░░┌─────────────────────────────────┐░░░░░░░░░░░░░░░░░░░░ │
│ ░░░░░░░░░░░░│                                 │░░░░░░░░░░░░░░░░░░░░ │
│ ░░░░░░░░░░░░│  Modal Title                [×] │░░░░░░░░░░░░░░░░░░░░ │
│ ░░░░░░░░░░░░│  ─────────────────────────────  │░░░░░░░░░░░░░░░░░░░░ │
│ ░░░░░░░░░░░░│                                 │░░░░░░░░░░░░░░░░░░░░ │
│ ░░░░░░░░░░░░│  Modal content goes here.       │░░░░░░░░░░░░░░░░░░░░ │
│ ░░░░░░░░░░░░│                                 │░░░░░░░░░░░░░░░░░░░░ │
│ ░░░░░░░░░░░░│  ─────────────────────────────  │░░░░░░░░░░░░░░░░░░░░ │
│ ░░░░░░░░░░░░│           [Cancel]  [Confirm]   │░░░░░░░░░░░░░░░░░░░░ │
│ ░░░░░░░░░░░░│                                 │░░░░░░░░░░░░░░░░░░░░ │
│ ░░░░░░░░░░░░└─────────────────────────────────┘░░░░░░░░░░░░░░░░░░░░ │
│ ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │
│ ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ │
└─────────────────────────────────────────────────────────────────────┘
        ↑ Backdrop: rgba(0,0,0,0.8)
```

#### Specifications

```css
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.8);
  z-index: var(--z-modal);

  display: flex;
  align-items: center;
  justify-content: center;
}

.modal {
  background: var(--bg-elevated);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-lg);
  width: 100%;
  max-width: 480px;
  max-height: 90vh;
  overflow: hidden;

  display: flex;
  flex-direction: column;
}

.modal-header {
  padding: var(--space-6);
  border-bottom: 1px solid var(--border-divider);
}

.modal-content {
  padding: var(--space-6);
  overflow-y: auto;
}

.modal-footer {
  padding: var(--space-6);
  border-top: 1px solid var(--border-divider);

  display: flex;
  justify-content: flex-end;
  gap: var(--space-3);
}
```

---

## 5. Screen Specifications

### 5.1 Landing Page

**Route:** `/`
**Purpose:** Convert visitors to users
**Target:** 2 actions only — Import or Sign Up

```
┌─────────────────────────────────────────────────────────────────────┐
│  [Logo]                                              [Sign In]      │
│                                                                     │
│                                                                     │
│                                                                     │
│                     Your project deserves                           │
│                        a home.                                      │
│                                                                     │
│              Get a professional page in 2 minutes.                  │
│                                                                     │
│         ┌───────────────────────────────────────────────┐          │
│         │  Paste GitHub URL...                    [Go]  │          │
│         └───────────────────────────────────────────────┘          │
│                                                                     │
│                    or  [Start from scratch]                         │
│                                                                     │
│                                                                     │
│         ┌─────────┐    ┌─────────┐    ┌─────────┐                  │
│         │ Example │    │ Example │    │ Example │                  │
│         │ Project │    │ Project │    │ Project │                  │
│         └─────────┘    └─────────┘    └─────────┘                  │
│                                                                     │
│                     "See what others built"                         │
│                                                                     │
│ ─────────────────────────────────────────────────────────────────  │
│                                                                     │
│              [About]   [Support]   © Buffalo Projects               │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

#### Elements

| Element | Specification |
|---------|---------------|
| Headline | `--text-display`, 32px, white, centered |
| Subheadline | `--text-body`, 16px, `--text-secondary`, centered |
| Import Input | Full width (max 560px), prominent |
| Alternative Link | Ghost button, `--text-tertiary` |
| Example Cards | 3 cards, auto-rotating or curated |
| Footer | Minimal, `--text-tertiary`, links only |

#### What's NOT Here

- Feature lists
- Pricing
- Testimonials grid
- Multiple CTAs
- Animation spectacle

### 5.2 Dashboard

**Route:** `/dashboard`
**Purpose:** See and manage your projects
**Primary Action:** Open project or Create new

#### Empty State (0 projects)

```
┌─────────────────────────────────────────────────────────────────────┐
│  [Logo]                                [Discover]  [?]  [Avatar]    │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│                                                                     │
│                                                                     │
│                                                                     │
│                    Create your first project                        │
│                                                                     │
│              Get a professional, shareable page                     │
│              for your project in minutes.                           │
│                                                                     │
│         ┌───────────────────────────────────────────────┐          │
│         │  Paste GitHub URL or website...         [Go]  │          │
│         └───────────────────────────────────────────────┘          │
│                                                                     │
│                    or  [Start from scratch]                         │
│                                                                     │
│                                                                     │
│                                                                     │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

#### With Projects (1-4 projects)

```
┌─────────────────────────────────────────────────────────────────────┐
│  [Logo]                                [Discover]  [?]  [Avatar]    │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│     Welcome back, Sarah                              [+ New]        │
│     3 projects · 2 published                                        │
│                                                                     │
│     ────────────────────────────────────────────────────────────    │
│                                                                     │
│     ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐  │
│     │                 │  │                 │  │                 │  │
│     │   [Cover]       │  │   [Cover]       │  │   [Cover]       │  │
│     │                 │  │                 │  │                 │  │
│     │   Acme App      │  │   Side Project  │  │   Open Tool     │  │
│     │   Widget mgmt   │  │   Fun thing     │  │   For devs      │  │
│     │                 │  │                 │  │                 │  │
│     │   ● Published   │  │   ● Published   │  │   ○ Draft       │  │
│     └─────────────────┘  └─────────────────┘  └─────────────────┘  │
│                                                                     │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

#### With Many Projects (5+ projects)

```
┌─────────────────────────────────────────────────────────────────────┐
│  [Logo]                                [Discover]  [?]  [Avatar]    │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│     Welcome back, Sarah                              [+ New]        │
│     8 projects · 5 published · 2.4k views                           │
│                                                                     │
│     [Search...]                                      [Filter ▾]     │
│                                                                     │
│     ────────────────────────────────────────────────────────────    │
│                                                                     │
│     ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐  │
│     │   Project 1     │  │   Project 2     │  │   Project 3     │  │
│     └─────────────────┘  └─────────────────┘  └─────────────────┘  │
│     ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐  │
│     │   Project 4     │  │   Project 5     │  │   Project 6     │  │
│     └─────────────────┘  └─────────────────┘  └─────────────────┘  │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

#### Progressive Disclosure Rules

| Projects | Filter Bar | Search | Stats |
|----------|------------|--------|-------|
| 0 | Hidden | Hidden | Hidden |
| 1-4 | Hidden | Hidden | Inline with greeting |
| 5-9 | Visible | Visible | Inline with greeting |
| 10+ | Visible | Prominent | Inline with greeting |

### 5.3 Editor

**Route:** `/edit/[code]`
**Purpose:** Polish project before publishing
**Concept:** Edit what you see (WYSIWYG)

```
┌─────────────────────────────────────────────────────────────────────┐
│  [← Back]   Acme App                    [Preview]  [Publish ▾]      │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌────────────────────────────────────────────────────────────────┐│
│  │                                                                ││
│  │                        [Cover Image]                           ││
│  │                      Click to change                           ││
│  │                                                                ││
│  └────────────────────────────────────────────────────────────────┘│
│                                                                     │
│  ┌────────────────────────────────────────────────────────────────┐│
│  │ Acme App                                                       ││
│  └────────────────────────────────────────────────────────────────┘│
│                                                                     │
│  ┌────────────────────────────────────────────────────────────────┐│
│  │ The future of widget management for modern teams.              ││
│  └────────────────────────────────────────────────────────────────┘│
│                                                                     │
│  ABOUT                                                              │
│  ┌────────────────────────────────────────────────────────────────┐│
│  │ Acme App helps teams manage their widgets with an intuitive    ││
│  │ interface and powerful automation features...                  ││
│  └────────────────────────────────────────────────────────────────┘│
│                                                                     │
│  LINKS                                                              │
│  ┌────────────────────────────────────────────────────────────────┐│
│  │ 🔗 github.com/acme/app                            [+ Add Link] ││
│  │ 🌐 acme.app                                                    ││
│  └────────────────────────────────────────────────────────────────┘│
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

#### Interaction Model

- **Click any field** → Edit inline
- **Auto-save** → Every 3 seconds, no save button
- **Preview button** → Opens full preview modal
- **Publish button** → Opens publish flow

#### Editor Sections

| Section | Required | Default State |
|---------|----------|---------------|
| Cover Image | No | Generated gradient |
| Title | Yes | From import or "Untitled" |
| One-liner | No | Empty |
| About | No | Empty |
| Links | No | From import |
| Tags | No | From import |
| Tech Stack | No | From import |

### 5.4 Public Project Page

**Route:** `/p/[slug]`
**Purpose:** Showcase project to the world
**THIS IS THE PRODUCT.**

```
┌─────────────────────────────────────────────────────────────────────┐
│  [Buffalo Logo]                                        [Sign In]    │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌────────────────────────────────────────────────────────────────┐│
│  │                                                                ││
│  │                                                                ││
│  │                     [HERO IMAGE]                               ││
│  │                                                                ││
│  │                                                                ││
│  └────────────────────────────────────────────────────────────────┘│
│                                                                     │
│                                                                     │
│     Acme App                                                        │
│     ════════════════════════════════════════                        │
│                                                                     │
│     The future of widget management                                 │
│     for modern teams.                                               │
│                                                                     │
│     ┌──────────┐  ┌──────────┐  ┌──────────┐                       │
│     │  GitHub  │  │  Website │  │  Demo    │                       │
│     └──────────┘  └──────────┘  └──────────┘                       │
│                                                                     │
│     ────────────────────────────────────────                        │
│                                                                     │
│     ABOUT                                                           │
│                                                                     │
│     Acme App helps teams manage their widgets with an              │
│     intuitive interface and powerful automation features.           │
│     Built for scale, designed for simplicity.                       │
│                                                                     │
│     ────────────────────────────────────────                        │
│                                                                     │
│     BUILT WITH                                                      │
│                                                                     │
│     [React]  [TypeScript]  [Tailwind]  [Firebase]                  │
│                                                                     │
│     ────────────────────────────────────────                        │
│                                                                     │
│                    Made with Buffalo                                │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

#### Design Quality Standards

This page must look like:
- A YC company page
- A premium portfolio
- Something worth sharing

This page must NOT look like:
- A database record
- A form submission
- "User-generated content"

#### Typography for Project Page

| Element | Size | Weight | Color |
|---------|------|--------|-------|
| Project Title | 32px | Bold | White |
| One-liner | 18px | Regular | `--text-secondary` |
| Section Titles | 12px | Medium, uppercase | `--text-tertiary` |
| Body Text | 16px | Regular | `--text-secondary` |
| Link Buttons | 14px | Medium | White |

---

## 6. Motion & Animation

### 6.1 Motion Philosophy

> **Animation should say "look what YOU made" not "look at our cool UI"**

#### What to Animate

- ✅ Project appearing for the first time
- ✅ Publish success moment
- ✅ URL being copied
- ✅ Content loading in
- ✅ User feedback (hover, press)

#### What NOT to Animate

- ❌ Navigation clicks
- ❌ Filter changes
- ❌ Routine transitions
- ❌ UI chrome

### 6.2 Timing Tokens

```typescript
const DURATION = {
  instant: 0,
  micro: 100,      // Hover states
  fast: 150,       // Button press, small interactions
  standard: 200,   // Default transitions
  smooth: 250,     // Content reveals
  slow: 350,       // Deliberate movements
  dramatic: 500,   // Page transitions, celebrations
}
```

### 6.3 Easing Functions

```typescript
const EASING = {
  // Standard (most common)
  default: [0.16, 1, 0.3, 1],      // Ease out expo - fast start, gentle end

  // Interactions
  spring: [0.34, 1.56, 0.64, 1],   // Slight overshoot

  // Enter/Exit
  enter: [0, 0, 0.2, 1],           // Ease out - content appearing
  exit: [0.4, 0, 1, 1],            // Ease in - content leaving
}
```

### 6.4 Spring Physics

The "Buffalo Bounce" — used for interactive elements.

```typescript
const SPRING = {
  // Default for buttons, cards
  default: {
    type: "spring",
    stiffness: 400,
    damping: 25,
    mass: 0.8,
  },

  // Gentle for larger elements
  gentle: {
    type: "spring",
    stiffness: 200,
    damping: 20,
    mass: 1,
  },

  // Snappy for small elements
  snappy: {
    type: "spring",
    stiffness: 500,
    damping: 30,
    mass: 0.5,
  },
}
```

### 6.5 Animation Recipes

#### Button Press

```typescript
const buttonPress = {
  whileTap: {
    scale: 0.97,
    transition: { duration: 0.1 }
  },
  whileHover: {
    y: -1,
    transition: { duration: 0.15 }
  },
}
```

#### Card Hover

```typescript
const cardHover = {
  whileHover: {
    y: -2,
    transition: { duration: 0.2, ease: EASING.default }
  },
}
```

#### Content Reveal (Scroll)

```typescript
const contentReveal = {
  initial: { opacity: 0, y: 20 },
  whileInView: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: EASING.default }
  },
  viewport: { once: true, margin: "-50px" },
}
```

#### Stagger Children

```typescript
const staggerContainer = {
  animate: {
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.1,
    }
  }
}

const staggerChild = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: EASING.default }
  },
}
```

#### Modal Open/Close

```typescript
const modalBackdrop = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.2 }
}

const modalContent = {
  initial: { opacity: 0, scale: 0.95, y: 10 },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: 0.25, ease: EASING.default }
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    transition: { duration: 0.15, ease: EASING.exit }
  },
}
```

#### Success Celebration (Publish)

```typescript
const successCheck = {
  initial: { scale: 0, rotate: -180 },
  animate: {
    scale: 1,
    rotate: 0,
    transition: SPRING.default
  },
}

const urlReveal = {
  initial: { opacity: 0, width: 0 },
  animate: {
    opacity: 1,
    width: "auto",
    transition: { duration: 0.4, ease: EASING.default, delay: 0.3 }
  },
}
```

### 6.6 Motion Rules

1. **If you notice it's slow, it's too slow**
2. **Spring for interactions, ease-out for reveals**
3. **150-250ms for most things**
4. **No animation > bad animation**
5. **Celebrate outputs, not UI**

---

## 7. Patterns & States

### 7.1 Empty States

Every empty state should be encouraging, not deflating.

```
┌─────────────────────────────────────────────────────────────────────┐
│                                                                     │
│                                                                     │
│                          [Illustration]                             │
│                                                                     │
│                    Create your first project                        │
│                                                                     │
│              Get a professional, shareable page                     │
│              for your project in minutes.                           │
│                                                                     │
│                      [Primary Action]                               │
│                                                                     │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

#### Components

- **Illustration**: Simple, on-brand, optional
- **Headline**: What they can do (not what's missing)
- **Description**: Why it's valuable
- **CTA**: Single, clear action

### 7.2 Loading States

Use skeleton screens that match the final layout exactly.

```
┌─────────────────────────────────────────────────────────────────────┐
│                                                                     │
│     ████████████████████                              [████]        │
│     █████████ ████████                                              │
│                                                                     │
│     ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐  │
│     │ ████████████████│  │ ████████████████│  │ ████████████████│  │
│     │ ████████████████│  │ ████████████████│  │ ████████████████│  │
│     │                 │  │                 │  │                 │  │
│     │ ██████████      │  │ ██████████      │  │ ██████████      │  │
│     │ ████████        │  │ ████████        │  │ ████████        │  │
│     │                 │  │                 │  │                 │  │
│     │ ██              │  │ ██              │  │ ██              │  │
│     └─────────────────┘  └─────────────────┘  └─────────────────┘  │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

#### Skeleton Specifications

```css
.skeleton {
  background: linear-gradient(
    90deg,
    var(--bg-surface) 0%,
    var(--bg-hover) 50%,
    var(--bg-surface) 100%
  );
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
  border-radius: var(--radius-sm);
}

@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
```

### 7.3 Error States

```
┌─────────────────────────────────────────────────────────────────────┐
│                                                                     │
│                          ⚠️                                         │
│                                                                     │
│                   Something went wrong                              │
│                                                                     │
│              We couldn't load your projects.                        │
│              Please try again.                                      │
│                                                                     │
│                       [Try Again]                                   │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

#### Error Message Guidelines

- **Be specific** when possible ("Couldn't connect to GitHub")
- **Offer action** ("Try again", "Check your connection")
- **Don't blame the user** ("Something went wrong" not "You did something wrong")

### 7.4 Success States

```
┌─────────────────────────────────────────────────────────────────────┐
│                                                                     │
│                          ✓                                          │
│                                                                     │
│                   Your project is live!                             │
│                                                                     │
│         ┌─────────────────────────────────────────────┐            │
│         │  buffalo.page/acme-app              [Copy]  │            │
│         └─────────────────────────────────────────────┘            │
│                                                                     │
│              Share on:  [Twitter]  [LinkedIn]                       │
│                                                                     │
│                        [Done]                                       │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

#### Success Animation

The checkmark draws itself (SVG path animation), then the URL fades in.

### 7.5 Form Validation

#### Inline Validation

```
Label
┌─────────────────────────────────────────────────────────────────────┐
│  Input value                                                        │
└─────────────────────────────────────────────────────────────────────┘
  ↳ Error message in red (--accent-error)
```

#### Validation Timing

- **On blur**: Validate when user leaves field
- **On change**: Clear error when user starts fixing
- **On submit**: Validate all and focus first error

---

## 8. Implementation Guide

### 8.1 File Structure

```
src/
├── design-system/
│   ├── tokens/
│   │   ├── colors.ts
│   │   ├── typography.ts
│   │   ├── spacing.ts
│   │   ├── motion.ts
│   │   └── index.ts
│   ├── components/
│   │   ├── Button/
│   │   │   ├── Button.tsx
│   │   │   ├── Button.test.tsx
│   │   │   └── index.ts
│   │   ├── Card/
│   │   ├── Input/
│   │   ├── Modal/
│   │   └── index.ts
│   └── patterns/
│       ├── EmptyState.tsx
│       ├── LoadingState.tsx
│       ├── ErrorState.tsx
│       └── SuccessState.tsx
```

### 8.2 Token Usage

```tsx
// ✅ CORRECT - Use design system tokens
import { colors, spacing, motion } from '@/design-system/tokens'

function MyComponent() {
  return (
    <motion.div
      style={{
        background: colors.bgSurface,
        padding: spacing[6],
      }}
      {...motion.fadeIn}
    >
      Content
    </motion.div>
  )
}

// ❌ WRONG - Hardcoded values
function BadComponent() {
  return (
    <div style={{ background: '#0a0a0a', padding: '24px' }}>
      Content
    </div>
  )
}
```

### 8.3 Component Pattern

```tsx
// Button.tsx
import { forwardRef } from 'react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'
import { buttonRecipe } from './Button.styles'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', loading, children, ...props }, ref) => {
    return (
      <motion.button
        ref={ref}
        className={cn(buttonRecipe({ variant, size }), className)}
        whileTap={{ scale: 0.97 }}
        whileHover={{ y: -1 }}
        disabled={loading || props.disabled}
        {...props}
      >
        {loading ? <Spinner /> : children}
      </motion.button>
    )
  }
)

Button.displayName = 'Button'
```

### 8.4 Tailwind Configuration

```js
// tailwind.config.js
module.exports = {
  theme: {
    extend: {
      colors: {
        canvas: '#000000',
        surface: '#0A0A0A',
        elevated: '#141414',
        hover: '#1A1A1A',

        'text-primary': '#FFFFFF',
        'text-secondary': '#A3A3A3',
        'text-tertiary': '#525252',

        'accent-primary': '#0070F3',
        'accent-success': '#10B981',
        'accent-warning': '#F59E0B',
        'accent-error': '#EF4444',
      },

      spacing: {
        '18': '4.5rem',  // 72px
        '88': '22rem',   // 352px
      },

      borderRadius: {
        'sm': '6px',
        'md': '8px',
        'lg': '12px',
        'xl': '16px',
      },

      transitionDuration: {
        '150': '150ms',
        '200': '200ms',
        '250': '250ms',
      },
    },
  },
}
```

---

## 9. Migration Plan

### Phase 1: Foundation (Week 1)

**Goal:** Lock down tokens, update Tailwind config

- [ ] Create `/design-system/tokens/` structure
- [ ] Define all color tokens
- [ ] Define typography scale
- [ ] Define spacing scale
- [ ] Define motion tokens
- [ ] Update `tailwind.config.js`
- [ ] Create CSS variables in `globals.css`

### Phase 2: Core Components (Week 1-2)

**Goal:** Rebuild fundamental components

- [ ] Button (all variants, sizes, states)
- [ ] Card (default, project card)
- [ ] Input (text, textarea, with validation)
- [ ] Modal/Dialog
- [ ] Navigation bar

### Phase 3: Key Screens (Week 2-3)

**Goal:** Implement new layouts

- [ ] Dashboard (empty, with projects, many projects)
- [ ] Landing page (simplified)
- [ ] Project page (public, the showcase)

### Phase 4: Editor (Week 3)

**Goal:** WYSIWYG editing experience

- [ ] Inline editing for all fields
- [ ] Auto-save implementation
- [ ] Preview mode
- [ ] Publish flow

### Phase 5: Polish (Week 4)

**Goal:** Motion and micro-interactions

- [ ] Page transitions
- [ ] Loading states (skeletons)
- [ ] Success celebrations
- [ ] Empty states
- [ ] Error states

### Phase 6: QA & Cleanup (Week 4)

**Goal:** Ensure consistency

- [ ] Visual QA pass (all screens)
- [ ] Motion QA pass (all interactions)
- [ ] Accessibility audit
- [ ] Remove old components
- [ ] Update documentation

---

## Appendix A: Color Palette Reference

```
BACKGROUNDS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Canvas     ████████  #000000  rgb(0, 0, 0)
Surface    ████████  #0A0A0A  rgb(10, 10, 10)
Elevated   ████████  #141414  rgb(20, 20, 20)
Hover      ████████  #1A1A1A  rgb(26, 26, 26)


TEXT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Primary    ████████  #FFFFFF  rgb(255, 255, 255)
Secondary  ████████  #A3A3A3  rgb(163, 163, 163)
Tertiary   ████████  #525252  rgb(82, 82, 82)
Disabled   ████████  #404040  rgb(64, 64, 64)


ACCENTS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Primary    ████████  #0070F3  Buffalo Blue
Success    ████████  #10B981  Green
Warning    ████████  #F59E0B  Amber
Error      ████████  #EF4444  Red


BORDERS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Default    rgba(255, 255, 255, 0.06)
Hover      rgba(255, 255, 255, 0.10)
Focus      rgba(0, 112, 243, 0.50)
```

---

## Appendix B: Typography Scale Reference

```
DISPLAY     32px  Bold (700)    Line: 1.2   Letter: -0.02em
TITLE       24px  Semi (600)    Line: 1.3   Letter: -0.02em
HEADING     18px  Medium (500)  Line: 1.4   Letter: -0.01em
BODY        16px  Regular (400) Line: 1.5   Letter: 0
SMALL       14px  Regular (400) Line: 1.5   Letter: 0
CAPTION     12px  Medium (500)  Line: 1.4   Letter: 0.02em
```

---

## Appendix C: Spacing Scale Reference

```
--space-1    4px    ▌
--space-2    8px    ██
--space-3    12px   ███
--space-4    16px   ████
--space-5    20px   █████
--space-6    24px   ██████
--space-8    32px   ████████
--space-10   40px   ██████████
--space-12   48px   ████████████
--space-16   64px   ████████████████
```

---

## Appendix D: Motion Reference

```
DURATIONS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

instant     0ms      (no animation)
micro       100ms    ▌        (hover states)
fast        150ms    █▌       (button press)
standard    200ms    ██       (default)
smooth      250ms    ██▌      (content reveals)
slow        350ms    ███▌     (deliberate)
dramatic    500ms    █████    (celebrations)


SPRINGS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

default     stiffness: 400, damping: 25, mass: 0.8
gentle      stiffness: 200, damping: 20, mass: 1.0
snappy      stiffness: 500, damping: 30, mass: 0.5
```

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 2.0.0 | 2025-12-16 | Design Team | Complete redesign - "Effortless Premium" |

---

*This document is the single source of truth for Buffalo Projects design decisions.*

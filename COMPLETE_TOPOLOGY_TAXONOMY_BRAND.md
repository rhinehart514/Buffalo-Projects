# Buffalo Projects - Complete Topology, Taxonomy & Brand System

**Date**: November 6, 2025
**Status**: Final Brand-Aligned Architecture
**Philosophy**: Community-first, founder-forward, minimal

---

## 🎯 Brand Identity Foundation

### Core Promise

**"A home for builders and their projects"**

### Voice Principles

- Clear, direct, warm
- Short sentences, no hype
- Celebrate progress, not perfection
- No emojis, no jargon
- Concrete outcomes over metaphors

### Visual System

```css
/* Monochrome Palette */
Canvas:    #000000  /* Pure black backgrounds */
Surfaces:  #0A0A0A / #0F0F0F / #171717  /* Elevated layers */
Type 1°:   #FAFAFA  /* Primary text */
Type 2°:   #A1A1A1  /* Secondary text */
Borders:   #2E2E2E  /* Subtle divisions */

/* Accent: White-as-primary */
Used for: CTAs, focus rings, important actions
```

### Typography

- **Geist Sans** - All UI, headings, body text
- **Geist Mono** - Code snippets, measurements only
- **Principles**: Tracking tight, generous leading, minimal weights

### Motion

- **Timing**: 80-120ms (fast and subtle)
- **Properties**: Opacity + translate only
- **Respect**: `prefers-reduced-motion`

---

## 🗺️ Complete Platform Taxonomy

### Top-Level Structure (Branded)

```
Buffalo Projects
│
├─ Gallery          (Browse projects)
├─ Workspace        (Build your project)
├─ Field Guide      (Resources & how-tos)
├─ Programs         (Seasons, rituals)
├─ Members          (Builder profiles)
└─ About           (Mission & team)
```

---

## 📐 URL Structure & Naming

### PUBLIC ROUTES

```
/                   Homepage
/gallery            Browse all projects
/gallery/[slug]     Individual project page

/field-guide        Resources & templates
/field-guide/[slug] Guide article

/programs           Seasons & rituals
/programs/season-01 Current season details

/about              Mission, team, contact
```

**Naming Rationale**:

- **"Gallery"** > "Projects" - More inviting, less transactional
- **"Field Guide"** > "Resources" - More helpful, less corporate
- **"Programs"** > "Events" - Ongoing rituals, not one-offs
- **"Members"** > "Users" - Community, not customers

---

### BUILDER ROUTES (Authenticated)

```
/workspace          Your projects dashboard
/workspace/new      Create new project

/project/[code]     Workspace editor
                    (BUF-XXXX format)

/profile            Your public profile
/profile/[username] Other builder's profile

/settings           Account settings
```

**Naming Rationale**:

- **"Workspace"** - Clear, builder-focused
- **"Project"** - Direct, no confusion
- **"Profile"** - Standard, familiar

---

### AUTHENTICATION

```
/join               Sign up (not "signup")
/sign-in            Sign in (not "login")
/reset-password     Password reset
```

**Naming Rationale**:

- **"Join"** > "Sign up" - Community language
- **"Sign in"** - Standard, clear

---

## 🏗️ Complete Site Architecture (Brand-Aligned)

### LAYER 1: PUBLIC DISCOVERY

#### Homepage (`/`)

```
┌─────────────────────────────────────────────────────┐
│                                                      │
│           Buffalo Projects                           │
│                                                      │
│     Build in public. Belong for the long run.       │
│                                                      │
│  Share your work, get kind teardowns, and earn a    │
│  lasting place in the gallery — beyond launch day.  │
│                                                      │
│  [Apply to Season 01]  [Browse the Gallery]         │
│                                                      │
└─────────────────────────────────────────────────────┘

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Recent from the Gallery

[Project Card] [Project Card] [Project Card]

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

How It Works

Be Seen
A project card that travels. Your work gets a
permanent home in the gallery.

Get Support
Teardowns, office hours, signal boosts. Kind,
actionable feedback from the community.

Leave a Trace
Your progress lives in the gallery and field guide.
Beyond launch day.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

This Season

Week 3 of 8 — 24 builders shipping

[Next: Show & Tell Thursday, 7pm EST]
```

---

#### Gallery (`/gallery`)

```
┌─────────────────────────────────────────────────────┐
│  Gallery                      [Search projects...]  │
├─────────────────────────────────────────────────────┤
│                                                      │
│  Filters:                                           │
│  [ All | Student | Independent | Season 01 ]        │
│  [ All Stages | Idea | Building | Shipped ]         │
│  Tags: [ AI ] [ SaaS ] [ Hardware ] ...             │
│                                                      │
│  ┌──────────────┐  ┌──────────────┐                │
│  │ BuffaloAI    │  │ EV Network   │                │
│  │              │  │              │                │
│  │ Building     │  │ Testing      │                │
│  │ Student      │  │ Independent  │                │
│  │ Season 01    │  │              │                │
│  │              │  │              │                │
│  │ 3 updates    │  │ 8 updates    │                │
│  └──────────────┘  └──────────────┘                │
│                                                      │
│  Sort: [ Recent | Progress | Alphabetical ]         │
│                                                      │
└─────────────────────────────────────────────────────┘
```

**Card Structure**:

```
┌──────────────────────────────────┐
│ Project Name                     │
│ One-line pitch                   │
│                                  │
│ [Stage Badge] [Type Badge]       │
│ [Season Badge] (if applicable)   │
│                                  │
│ Tags: AI, Healthcare             │
│                                  │
│ Progress: 3 updates this week    │
│                                  │
│ Builder: Name (Student/Indie)    │
└──────────────────────────────────┘
```

**Design Notes**:

- White/[0.08] borders
- Hover: Slight elevation
- Monochrome with white accents
- Minimal, not flashy

---

#### Project Page (`/gallery/[slug]`)

```
┌─────────────────────────────────────────────────────┐
│  ← Gallery                                          │
├─────────────────────────────────────────────────────┤
│                                                      │
│  BuffaloAI                                          │
│  AI-powered assistant for Buffalo neighborhoods     │
│                                                      │
│  By John Smith · Student · UB Computer Science      │
│  Building · Season 01 · Week 3                      │
│                                                      │
│  [Live Demo] [GitHub]                               │
│                                                      │
├─────────────────────────────────────────────────────┤
│                                                      │
│  About                                              │
│  ─────                                              │
│                                                      │
│  [Full project description]                         │
│                                                      │
│  Problem: [Details]                                 │
│  Solution: [Details]                                │
│  Tech: React, Node.js, OpenAI                       │
│                                                      │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │
│                                                      │
│  Progress Updates                                   │
│  ────────────────                                   │
│                                                      │
│  Week 3: Shipped v0.2 with voice commands          │
│  Week 2: Added neighborhood data integration        │
│  Week 1: MVP with basic Q&A                         │
│                                                      │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │
│                                                      │
│  Looking For                                        │
│  ───────────                                        │
│                                                      │
│  • Technical mentorship (AI/ML)                     │
│  • User testers in Buffalo                          │
│                                                      │
│  [Contact Builder] (Phase 2)                        │
│                                                      │
├─────────────────────────────────────────────────────┤
│                                                      │
│  About the Builder                                  │
│  ─────────────────                                  │
│                                                      │
│  John Smith                                         │
│  UB Computer Science · Class of 2025                │
│  Buffalo, NY                                        │
│                                                      │
│  Other projects: Weather App, Course Project        │
│                                                      │
│  [View Profile]                                     │
│                                                      │
└─────────────────────────────────────────────────────┘
```

---

#### Field Guide (`/field-guide`)

```
┌─────────────────────────────────────────────────────┐
│  Field Guide                                        │
├─────────────────────────────────────────────────────┤
│                                                      │
│  Checklists and templates that ship. No fluff.      │
│                                                      │
│  Getting Started                                    │
│  • Your first project card                          │
│  • Writing a good one-liner                         │
│  • Weekly update template                           │
│                                                      │
│  Building                                           │
│  • Business Model Canvas guide                      │
│  • Pivot detection checklist                        │
│  • Evidence attachment best practices               │
│                                                      │
│  Shipping                                           │
│  • Launch checklist                                 │
│  • Demo video tips                                  │
│  • Public showcase guide                            │
│                                                      │
│  Community                                          │
│  • How teardowns work                               │
│  • Giving good feedback                             │
│  • Office hours etiquette                           │
│                                                      │
└─────────────────────────────────────────────────────┘
```

---

#### Programs (`/programs`)

```
┌─────────────────────────────────────────────────────┐
│  Programs                                           │
├─────────────────────────────────────────────────────┤
│                                                      │
│  Season 01                                          │
│  Week 3 of 8 · 24 builders                         │
│  ──────────────────                                │
│                                                      │
│  8 weeks of building in public. Weekly rituals,     │
│  kind teardowns, and a lasting place in the gallery.│
│                                                      │
│  [Apply to Season 01]                               │
│                                                      │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │
│                                                      │
│  This Week                                          │
│  ─────────                                          │
│                                                      │
│  Thursday, Nov 7 · 7pm EST                          │
│  Show & Tell                                        │
│  3 builders share progress                          │
│  [Add to calendar]                                  │
│                                                      │
│  Thursday, Nov 7 · 8pm EST                          │
│  Teardown Thursday                                  │
│  Live project feedback                              │
│  [Add to calendar]                                  │
│                                                      │
│  Friday, Nov 8                                      │
│  Signal Boost Friday                                │
│  One builder, one ask                               │
│                                                      │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │
│                                                      │
│  How Seasons Work                                   │
│  ────────────────                                   │
│                                                      │
│  • 8 weeks, weekly updates                          │
│  • Weekly show & tell (archived)                    │
│  • Teardown Thursdays                               │
│  • Signal Boost Fridays                             │
│  • Office hours (rotating stewards)                 │
│  • Gallery drop at close                            │
│                                                      │
│  No fees. No fluff. Weekly updates.                 │
│                                                      │
└─────────────────────────────────────────────────────┘
```

---

### LAYER 2: BUILDER WORKSPACE

#### Workspace Dashboard (`/workspace`)

```
┌─────────────────────────────────────────────────────┐
│  Your Workspace                  [New Project]      │
├─────────────────────────────────────────────────────┤
│                                                      │
│  Active Projects                                    │
│  ───────────────                                    │
│                                                      │
│  ┌──────────────────────────────────────────────┐  │
│  │ BuffaloAI                        BUF-2847    │  │
│  │ Building · Public                            │  │
│  │                                              │  │
│  │ Last update: 2 days ago                      │  │
│  │ Canvas: 60% · Journal: 12 entries            │  │
│  │                                              │  │
│  │ [Open Editor] [View in Gallery]              │  │
│  └──────────────────────────────────────────────┘  │
│                                                      │
│  ┌──────────────────────────────────────────────┐  │
│  │ Healthcare App                   BUF-3921    │  │
│  │ Idea · Private                               │  │
│  │                                              │  │
│  │ Last update: 1 week ago                      │  │
│  │ Canvas: 30% · Journal: 4 entries             │  │
│  │                                              │  │
│  │ [Open Editor] [Publish to Gallery]           │  │
│  └──────────────────────────────────────────────┘  │
│                                                      │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │
│                                                      │
│  Updates Due                                        │
│  ────────────                                       │
│                                                      │
│  Season 01 weekly update due Friday                 │
│  [Share progress]                                   │
│                                                      │
└─────────────────────────────────────────────────────┘
```

---

#### Project Editor (`/project/[code]`)

```
┌─────────────────────────────────────────────────────┐
│  BuffaloAI (BUF-2847)                               │
│  Building · Public                                   │
├─────────────────────────────────────────────────────┤
│                                                      │
│  Tabs: Overview | Canvas | Journal | Settings      │
│                                                      │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │
│                                                      │
│  [OVERVIEW TAB]                                     │
│                                                      │
│  Progress This Week                                 │
│  ──────────────────                                 │
│                                                      │
│  • Shipped v0.2 with voice commands                 │
│  • Added neighborhood data                          │
│  • 12 new users testing                             │
│                                                      │
│  [Share update to Season 01]                        │
│                                                      │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │
│                                                      │
│  Canvas Completion: 60%                             │
│  • Customer Segments ✓                              │
│  • Value Propositions ✓                             │
│  • Revenue Streams [In progress]                    │
│                                                      │
│  Recent Pivots: 1                                   │
│  Journal Entries: 12                                │
│                                                      │
└─────────────────────────────────────────────────────┘
```

**Canvas Tab**:

- All 9 BMC fields
- Rich text editing
- AI assist (Gemini)
- Evidence attachments
- Version control

**Journal Tab**:

- Timestamped entries
- Markdown support
- Tag: Milestone, Pivot, Learning
- Attach to specific canvas fields

**Settings Tab**:

- Privacy: Public/Private
- Gallery integration
- Custom slug
- Delete project

---

### LAYER 3: MEMBER PROFILES

#### Your Profile (`/profile`)

```
┌─────────────────────────────────────────────────────┐
│  Your Profile                        [Edit]         │
├─────────────────────────────────────────────────────┤
│                                                      │
│  John Smith                                         │
│  Student · UB Computer Science · Class of 2025      │
│  Buffalo, NY                                        │
│                                                      │
│  Building AI tools to help Buffalo neighborhoods    │
│  access information and resources.                  │
│                                                      │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │
│                                                      │
│  Projects (3)                                       │
│  ─────────                                          │
│                                                      │
│  • BuffaloAI (Building)                             │
│  • Weather App (Shipped)                            │
│  • Course Project (Complete)                        │
│                                                      │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │
│                                                      │
│  Activity                                           │
│  ────────                                           │
│                                                      │
│  Season 01 · Week 3                                 │
│  12 weekly updates shared                           │
│  3 Show & Tell appearances                          │
│                                                      │
└─────────────────────────────────────────────────────┘
```

#### Other Builder Profile (`/profile/[username]`)

```
┌─────────────────────────────────────────────────────┐
│  ← Members                                          │
├─────────────────────────────────────────────────────┤
│                                                      │
│  Sarah Martinez                                     │
│  Independent · First-time Founder                   │
│  Buffalo, NY · 43North Alumni                       │
│                                                      │
│  Building EV charging infrastructure for upstate NY.│
│  Former engineer at Tesla.                          │
│                                                      │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │
│                                                      │
│  Projects (2)                                       │
│  ─────────                                          │
│                                                      │
│  • EV Charging Network (Building)                   │
│  • Previous: SolarTech (Exited 2020)                │
│                                                      │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │
│                                                      │
│  [Contact Sarah] (Phase 2)                          │
│                                                      │
└─────────────────────────────────────────────────────┘
```

---

## 📝 Complete Taxonomy System

### Project States

```
Stage:
├─ Idea        (Initial concept)
├─ Building    (Active development)
├─ Testing     (Beta/pilot)
└─ Shipped     (Live/launched)

Privacy:
├─ Private     (Workspace only)
└─ Public      (In gallery)

Type:
├─ Student     (University-affiliated)
└─ Independent (Entrepreneur/maker)

Season:
├─ Season 01   (Current cohort)
├─ Season 02   (Future)
└─ None        (Outside seasons)
```

### Builder Types

```
Student:
├─ University      (UB, Buffalo State, etc.)
├─ Graduation year (2025, 2026, etc.)
├─ Major/program   (Computer Science, etc.)
└─ Faculty advisor (Optional)

Independent:
├─ Builder type    (First-time, Serial, etc.)
├─ Buffalo connection (43North, Location, etc.)
└─ Previous projects (Optional)
```

### Content Types

```
Gallery:
├─ Project Cards   (Main showcase)
├─ Updates         (Weekly progress)
└─ Snapshots       (Before/after)

Field Guide:
├─ Checklists      (Actionable templates)
├─ Templates       (Copy/paste)
└─ Essays          (Short, declarative)

Programs:
├─ Seasons         (8-week cohorts)
├─ Rituals         (Weekly recurring)
└─ Drops           (Gallery showcases)
```

---

## 🎨 Component Design Standards

### Buttons

**Primary (White Fill)**:

```tsx
<button className="bg-white text-black hover:bg-white/90">
  Apply to Season 01
</button>
```

**Secondary (Outline)**:

```tsx
<button className="border border-white/20 text-white hover:bg-white/5">
  Browse the Gallery
</button>
```

**Tertiary (Ghost)**:

```tsx
<button className="text-white hover:bg-white/5">Learn More</button>
```

### Cards

**Project Card**:

```tsx
<div className="border border-white/[0.08] bg-[#0F0F0F] rounded-lg p-6 hover:border-white/[0.15] transition-all duration-100">
  {/* Content */}
</div>
```

**Elevated Card**:

```tsx
<div className="border border-white/[0.08] bg-[#171717] rounded-lg p-6 shadow-lg">
  {/* Content */}
</div>
```

### Typography

**Headlines**:

```tsx
<h1 className="font-sans text-4xl tracking-tight leading-tight">
  Build in public. Belong for the long run.
</h1>
```

**Body Text**:

```tsx
<p className="font-sans text-base text-[#A1A1A1] leading-relaxed">
  Share your work, get kind teardowns, and earn a lasting place in the gallery —
  beyond launch day.
</p>
```

**Labels**:

```tsx
<span className="font-sans text-sm uppercase tracking-wider text-[#A1A1A1]">
  Season 01
</span>
```

### Badges

**Stage Badge**:

```tsx
<span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-white/10 text-white border border-white/20">
  Building
</span>
```

**Type Badge**:

```tsx
<span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-white/5 text-[#A1A1A1]">
  Student
</span>
```

---

## 🎯 Navigation Structure

### Global Navigation (All Pages)

**Unauthenticated**:

```
Logo | Gallery | Field Guide | Programs | About | [Join] [Sign In]
```

**Authenticated**:

```
Logo | Gallery | Field Guide | Programs | Workspace | [Profile Icon]
```

**Mobile** (Hamburger):

```
Gallery
Field Guide
Programs
About
─────────
Workspace
Profile
Settings
─────────
Sign Out
```

---

## 📊 Information Hierarchy

### Homepage Priority

1. **Hero** - Brand promise (6-9 words)
2. **Subhead** - Value proposition (1 sentence)
3. **Primary CTA** - Apply to Season 01
4. **Secondary CTA** - Browse the Gallery
5. **Recent Projects** - Gallery preview
6. **How It Works** - Be Seen, Get Support, Leave a Trace
7. **This Season** - Current stats

### Gallery Priority

1. **Search** - Primary action
2. **Filters** - Student/Indie, Stage, Season, Tags
3. **Project Cards** - Grid display
4. **Sort** - Recent, Progress, Alphabetical

### Project Page Priority

1. **Project Info** - Name, pitch, builder
2. **Links** - Live demo, GitHub
3. **About** - Full description
4. **Progress Updates** - Weekly snapshots
5. **Looking For** - Connection needs
6. **Builder Info** - Profile preview

---

## 🔤 Copy Standards by Context

### Homepage

```
Hero: "Build in public. Belong for the long run."
Subhead: "Share your work, get kind teardowns, and earn
         a lasting place in the gallery — beyond launch day."
Primary CTA: "Apply to Season 01"
Secondary CTA: "Browse the Gallery"
```

### Gallery

```
Header: "Gallery"
Empty state: "No projects match your filters. Try adjusting
             your search."
Loading: "Loading projects..."
```

### Project Pages

```
Back link: "← Gallery"
No updates: "No progress updates yet."
Looking for: "This builder is looking for:"
```

### Forms

```
Errors: "This field is required."
Success: "Project published to gallery."
Loading: "Publishing..."
```

### Navigation

```
Authenticated: "Workspace" not "Dashboard"
Sign out: "Sign Out" not "Logout"
Profile: "Profile" not "Account"
```

---

## 🎓 Key Brand Insights

`★ Insight ─────────────────────────────────────`
**Why "Gallery" over "Projects"**: Gallery implies curation and permanence. Projects feels transactional. We're building a lasting collection, not a directory of attempts.

**Why "Field Guide" over "Resources"**: Field Guide suggests practical, battle-tested knowledge. Resources sounds corporate and generic.

**Why "Workspace" over "Studio/Dashboard"**: Workspace is neutral, functional, clear. Studio might feel too creative-focused. Dashboard sounds SaaS-y.
`─────────────────────────────────────────────────`

`★ Insight ─────────────────────────────────────`
**Monochrome as Signal**: The all-black, minimal aesthetic does three things:

1. Focuses attention on content (projects, not chrome)
2. Signals seriousness and longevity (not trendy)
3. Unifies disparate projects (consistent frame)

White accents = importance. Used sparingly for CTAs and focus states.
`─────────────────────────────────────────────────`

`★ Insight ─────────────────────────────────────`
**Seasons as Structure**: 8-week cohorts create:

- Urgency (join this season)
- Rhythm (weekly rituals)
- Belonging (cohort identity)
- Milestones (gallery drop)

Not a feature, a ritual. This is community-first design.
`─────────────────────────────────────────────────`

---

## ✅ Implementation Checklist

### Brand Application

- [ ] Apply `.brand-mono` class to root element
- [ ] Update all routes to new naming (gallery, field-guide, etc.)
- [ ] Replace emoji usage with text badges
- [ ] Update copy to brand voice
- [ ] Implement Geist Sans/Mono consistently

### Navigation

- [ ] Rename "Projects" → "Gallery"
- [ ] Add "Field Guide" section
- [ ] Add "Programs" section
- [ ] Update authenticated navigation

### Components

- [ ] Redesign buttons (outline-first)
- [ ] Redesign cards (minimal borders)
- [ ] Update badge system
- [ ] Apply monochrome palette

### Content

- [ ] Rewrite homepage hero
- [ ] Create field guide articles
- [ ] Define Season 01 details
- [ ] Write program descriptions

---

_Complete taxonomy: Gallery, Workspace, Field Guide, Programs, Members_
_Brand voice: Clear, direct, warm. No hype, no emojis._
_Visual system: Monochrome with white accents. Geist typography._
_Philosophy: Community-first, founder-forward, minimal._

🦬 **Buffalo Projects: A home for builders and their projects.**

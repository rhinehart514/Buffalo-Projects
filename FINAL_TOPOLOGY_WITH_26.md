# Buffalo Projects - Final Topology with '26

**Date**: November 6, 2025
**Philosophy**: Gallery-first showcase, '26 unlocks with the new year
**Brand**: Monochrome, community-first, minimal

---

## 🎯 Core Concept: '26

### What is '26?

**'26 = The full platform unlocks January 1st, 2026**

**Before '26** (Now - Dec 31, 2025):

- Gallery is live (browse, add projects)
- Workspace is live (build privately)
- '26 section is **locked** with countdown

**After '26** (Jan 1, 2026+):

- Gallery + Workspace (continue as normal)
- '26 unlocks → Becomes **Programs**
- Programs contains:
  - Field Guide (resources, how-tos)
  - Seasons (8-week cohorts)
  - Resources (Buffalo ecosystem)
  - Community rituals

---

## 🗺️ Complete Site Architecture

### PUBLIC ROUTES (Available Now)

```
/                   Homepage
/gallery            Browse all projects
/gallery/[slug]     Individual project page
/about              Mission, team, contact

/26                 LOCKED until Jan 1, 2026
                    (Countdown + waitlist)
```

### BUILDER ROUTES (Available Now)

```
/workspace          Your projects dashboard
/workspace/new      Create new project
/project/[code]     Workspace editor (BUF-XXXX)

/profile            Your public profile
/profile/[username] Other builder's profile

/join               Sign up
/sign-in            Sign in
```

### LOCKED ROUTES (Unlocks Jan 1, 2026)

```
/26 → Redirects to /programs

/programs           Seasons, rituals, events
/programs/season-01 Current season
/programs/rituals   Weekly structure

/field-guide        How-tos, templates, checklists
/field-guide/[slug] Individual guide

/resources          Buffalo ecosystem directory
/resources/funding  Funding options
/resources/space    Coworking spaces
```

---

## 🎨 Homepage Design (Pre-'26)

```
┌─────────────────────────────────────────────────────┐
│                                                      │
│           Buffalo Projects                           │
│                                                      │
│     Build in public. Belong for the long run.       │
│                                                      │
│  Share your work, get feedback, and earn a lasting  │
│  place in the gallery.                              │
│                                                      │
│  [Browse Gallery]  [Add Your Project]               │
│                                                      │
└─────────────────────────────────────────────────────┘

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Recent Projects

[Card] [Card] [Card] [Card]

[View All in Gallery]

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Two Modes

┌──────────────────────┐  ┌──────────────────────┐
│ Gallery              │  │ Workspace            │
│                      │  │                      │
│ Quick showcase       │  │ Full development     │
│ 2-minute add         │  │ Business Model       │
│ Public immediately   │  │ Journal & docs       │
│ Student or indie     │  │ Publish when ready   │
│                      │  │                      │
│ [Add Project]        │  │ [Create Workspace]   │
└──────────────────────┘  └──────────────────────┘

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Coming in '26

┌─────────────────────────────────────────────────────┐
│                                                      │
│  Full platform unlocks January 1st, 2026            │
│                                                      │
│  ⏰  54 days : 12 hours : 34 minutes                │
│                                                      │
│  Launching:                                         │
│  • Seasons (8-week cohorts)                         │
│  • Field Guide (templates & how-tos)                │
│  • Resources (Buffalo ecosystem)                    │
│  • Weekly rituals & community events                │
│                                                      │
│  [Get notified when '26 launches]                   │
│                                                      │
└─────────────────────────────────────────────────────┘
```

---

## 🔒 The '26 Section (Locked State)

### Route: `/26`

```
┌─────────────────────────────────────────────────────┐
│                                                      │
│                      '26                             │
│                                                      │
│          Unlocks January 1st, 2026                  │
│                                                      │
│  ⏰  54 days : 12 hours : 34 minutes                │
│                                                      │
└─────────────────────────────────────────────────────┘

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

What's Launching

┌──────────────────────────────────────────────────┐
│  Seasons                                         │
│  ────────                                        │
│                                                  │
│  8-week cohorts for focused building.           │
│  Weekly show & tell, teardowns, signal boosts.  │
│                                                  │
└──────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────┐
│  Field Guide                                     │
│  ───────────                                     │
│                                                  │
│  Checklists, templates, and how-tos that ship.  │
│  Business model canvas guide, pitch templates.  │
│                                                  │
└──────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────┐
│  Resources                                       │
│  ─────────                                       │
│                                                  │
│  Complete Buffalo ecosystem directory.           │
│  Funding, workspace, accelerators, networking.   │
│                                                  │
└──────────────────────────────────────────────────┘

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Get Early Access

[Enter your email]

[Notify me when '26 launches]

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

In the meantime

Gallery is live — browse projects and add yours.
Workspace is live — start building with full tools.

[Browse Gallery]  [Create Workspace]
```

---

## 🎯 Navigation Structure

### Global Navigation (Pre-'26)

**Unauthenticated**:

```
Logo | Gallery | '26 [LOCKED] | About | [Join] [Sign In]
```

**Authenticated**:

```
Logo | Gallery | '26 [LOCKED] | Workspace | [Profile]
```

**Mobile**:

```
Gallery
'26 [LOCKED]
About
──────────
Workspace (if auth)
Profile (if auth)
Settings (if auth)
──────────
Sign Out (if auth)
```

---

### Global Navigation (Post-'26, Jan 1 2026)

**Unauthenticated**:

```
Logo | Gallery | Programs | About | [Join] [Sign In]
```

**'26 becomes dropdown**:

```
Programs ▾
├─ Season 01
├─ Field Guide
└─ Resources
```

**Authenticated**:

```
Logo | Gallery | Programs | Workspace | [Profile]
```

---

## 📐 Complete URL Structure

### Available Now (Pre-'26)

```
PUBLIC:
/                   Homepage
/gallery            Browse projects
/gallery/[slug]     Project page
/about              About page
/26                 Locked (countdown + waitlist)

AUTH:
/join               Sign up
/sign-in            Sign in

BUILDER:
/workspace          Dashboard
/workspace/new      Create project
/project/[code]     Editor
/profile            Your profile
/profile/[user]     Other profiles
/settings           Account settings
```

### Unlocks Jan 1, 2026

```
/26 → redirects to /programs

PROGRAMS:
/programs                   Overview
/programs/season-01         Current season
/programs/season-01/apply   Application
/programs/rituals           Weekly structure
/programs/calendar          Events calendar

FIELD GUIDE:
/field-guide                Guide home
/field-guide/getting-started  First project
/field-guide/canvas-guide     BMC tutorial
/field-guide/launch-checklist Launch prep
/field-guide/feedback-guide   Giving feedback

RESOURCES:
/resources                  Resource home
/resources/funding          Funding options
/resources/workspace        Coworking spaces
/resources/accelerators     Programs
/resources/networking       Events & groups
/resources/education        Courses & workshops
```

---

## 🎨 Visual Design: Locked State

### Lock Badge/Indicator

```tsx
<div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-white/20 bg-white/5">
  <svg className="w-3 h-3" fill="currentColor">
    {/* Lock icon */}
  </svg>
  <span className="text-xs font-medium">Unlocks Jan 1, 2026</span>
</div>
```

### Countdown Timer Component

```tsx
<div className="text-center space-y-4">
  <div className="text-6xl font-mono tracking-tight">54 : 12 : 34</div>
  <div className="flex justify-center gap-8 text-xs uppercase tracking-wider text-[#A1A1A1]">
    <span>Days</span>
    <span>Hours</span>
    <span>Minutes</span>
  </div>
</div>
```

### Navigation Lock State

```tsx
<Link
  href="/26"
  className="flex items-center gap-2 text-[#A1A1A1] hover:text-white"
>
  '26
  <svg className="w-3 h-3" fill="currentColor">
    {/* Lock icon */}
  </svg>
</Link>
```

---

## 📊 Information Hierarchy (Pre-'26)

### Priority 1: Gallery (Primary)

- Browse projects
- Search and filter
- Add your project
- **This is the main value now**

### Priority 2: Workspace (Secondary)

- For builders who want full tools
- BMC, journal, documents
- Publish to gallery when ready

### Priority 3: '26 (Teaser)

- Locked but visible
- Creates anticipation
- Countdown timer
- Waitlist capture

### Priority 4: About

- Mission and team
- Contact information

---

## 🎯 User Journeys

### Journey 1: New Visitor (Pre-'26)

```
1. Land on homepage
   ↓
2. See: "Build in public. Belong for the long run."
   ↓
3. Options:
   a) Browse Gallery → See projects
   b) Add Project → Quick add
   c) Create Workspace → Full tools
   d) Check out '26 → Locked (countdown)
   ↓
4. Most likely: Browse Gallery
   ↓
5. Find interesting project
   ↓
6. Think: "I should add mine"
   ↓
7. Add project (2 min) OR Create workspace (full)
```

### Journey 2: Returning Builder (Pre-'26)

```
1. Sign in
   ↓
2. Go to Workspace
   ↓
3. Update project (BMC, journal)
   ↓
4. See '26 countdown in navigation
   ↓
5. Click '26 → See what's coming
   ↓
6. Join waitlist for early access
   ↓
7. Return to workspace
```

### Journey 3: Post-'26 (Jan 1, 2026+)

```
1. Visit site (Jan 1, 2026)
   ↓
2. '26 has unlocked → Now "Programs"
   ↓
3. Navigation: Gallery | Programs | Workspace
   ↓
4. Click Programs → See:
   - Season 01 application
   - Field Guide resources
   - Buffalo Resources directory
   - Weekly rituals schedule
   ↓
5. Apply to Season 01
   ↓
6. Join cohort, participate in rituals
```

---

## 💡 Why '26 Strategy Works

`★ Insight ─────────────────────────────────────`
**Forced Simplicity with Built-in Growth**: By locking Programs/Field Guide/Resources until Jan 1, we:

1. **Ship faster** - Only build Gallery + Workspace now
2. **Create anticipation** - Countdown creates urgency
3. **Validate interest** - Waitlist shows demand
4. **Focus users** - Gallery is the clear main feature
5. **Natural growth** - Platform expands on a specific date

The lock isn't a paywall—it's a launch date. Everyone unlocks together.
`─────────────────────────────────────────────────`

`★ Insight ─────────────────────────────────────`
**'26 as Brand Element**: The abbreviated year format ('26, not "2026") becomes:

- Memorable shorthand
- Community rallying point
- Marketing hook ("Are you ready for '26?")
- Future-forward signal

It's not "features coming soon"—it's "the next chapter of Buffalo Projects."
`─────────────────────────────────────────────────`

`★ Insight ─────────────────────────────────────`
**Scarcity Creates Value**: Season 01 becomes special because:

- It's the FIRST cohort after '26 unlocks
- Limited time (8 weeks)
- Limited spots (if we choose)
- New Year timing (fresh starts)

People want to be part of the founding cohort. The lock builds that desire.
`─────────────────────────────────────────────────`

---

## 🛠️ Technical Implementation

### Database Schema for '26 Waitlist

```typescript
interface TwentySixWaitlist {
  id: string;
  email: string;
  name: string;
  joinedAt: Timestamp;
  notified: boolean; // Set true on Jan 1, 2026
  interests: string[]; // Which parts of '26 they want
}
```

### Feature Flag for '26 Unlock

```typescript
// src/config/featureFlags.ts
export const TWENTY_SIX_UNLOCKED =
  new Date() >= new Date('2026-01-01T00:00:00-05:00');

// Usage:
if (TWENTY_SIX_UNLOCKED) {
  return <ProgramsPage />;
} else {
  return <TwentySixLockedPage />;
}
```

### Countdown Component

```typescript
'use client';

import { useEffect, useState } from 'react';

const LAUNCH_DATE = new Date('2026-01-01T00:00:00-05:00');

export function TwentySixCountdown() {
  const [timeLeft, setTimeLeft] = useState(calculateTimeLeft());

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(calculateTimeLeft());
    }, 60000); // Update every minute

    return () => clearInterval(timer);
  }, []);

  function calculateTimeLeft() {
    const now = new Date();
    const difference = LAUNCH_DATE.getTime() - now.getTime();

    if (difference <= 0) {
      return { days: 0, hours: 0, minutes: 0 };
    }

    return {
      days: Math.floor(difference / (1000 * 60 * 60 * 24)),
      hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
      minutes: Math.floor((difference / 1000 / 60) % 60),
    };
  }

  return (
    <div className="text-center space-y-4">
      <div className="font-mono text-6xl tracking-tight">
        {String(timeLeft.days).padStart(2, '0')} :
        {String(timeLeft.hours).padStart(2, '0')} :
        {String(timeLeft.minutes).padStart(2, '0')}
      </div>
      <div className="flex justify-center gap-8 text-xs uppercase tracking-wider text-[#A1A1A1]">
        <span>Days</span>
        <span>Hours</span>
        <span>Minutes</span>
      </div>
    </div>
  );
}
```

---

## 📅 Launch Timeline

### Now → Dec 31, 2025 (Pre-'26)

**Available**:

- Gallery (browse, search, add)
- Workspace (BMC, journal, docs)
- Profiles
- Authentication

**Locked**:

- Programs (seasons, rituals)
- Field Guide (templates, how-tos)
- Resources (Buffalo directory)

**Visible**:

- '26 in navigation (locked)
- Countdown on /26 page
- "Coming in '26" banners
- Waitlist signup

---

### Jan 1, 2026 (Launch Day)

**Midnight (12:00am EST)**:

- Feature flag flips: `TWENTY_SIX_UNLOCKED = true`
- '26 redirects to /programs
- Navigation updates: '26 → Programs (dropdown)
- Email all waitlist members

**What Goes Live**:

- Programs overview page
- Season 01 application
- Field Guide (all articles)
- Resources directory
- Rituals schedule
- Community calendar

**Announcement**:

- "Buffalo Projects '26 is live"
- Email blast to waitlist (~500-1000 people)
- Social media campaign
- Local media outreach

---

### Jan 1-15, 2026 (Season 01 Applications)

**Goal**: Get 30-50 builders to apply

**Activities**:

- Weekly reminders
- Feature interesting projects
- Show what Season 01 includes
- Create FOMO (limited spots?)

**Close applications**: Jan 15, 2026

---

### Jan 20 - March 15, 2026 (Season 01)

**8-week cohort runs**:

- Weekly show & tell (Thursdays)
- Weekly teardowns (Thursdays)
- Signal boost Fridays
- Office hours (rotating)
- Gallery drop at end (March 15)

---

## 🎨 Marketing Copy for '26

### Homepage Banner

```
'26 unlocks January 1st
Seasons, field guide, and Buffalo resources launching
[Join the waitlist]
```

### /26 Page Hero

```
'26

The full platform launches January 1st, 2026

Seasons · Field Guide · Resources · Rituals

[Countdown: 54 days : 12 hours : 34 minutes]

[Get early access]
```

### Navigation Lock Tooltip

```
'26 [LOCKED]
Unlocks Jan 1, 2026
Click to see what's coming
```

### Email Waitlist Confirmation

```
Subject: You're on the '26 waitlist

You'll get early access when Buffalo Projects '26
launches on January 1st, 2026.

Launching:
• Season 01 (8-week cohort)
• Field Guide (templates & how-tos)
• Resources (complete Buffalo directory)
• Weekly rituals (show & tell, teardowns)

In the meantime:
• Add your project to the gallery
• Start building in workspace
• Connect with other Buffalo builders

We'll email you on Jan 1st.

Build in public. Belong for the long run.
```

---

## ✅ Implementation Checklist

### Phase 1: Gallery + Workspace (Now - Dec 15)

- [ ] Build gallery (browse, search, add)
- [ ] Build workspace (BMC, journal, docs)
- [ ] Build profiles
- [ ] Authentication flows

### Phase 2: '26 Lock (Dec 15-31)

- [ ] Create /26 locked page
- [ ] Countdown component
- [ ] Waitlist system
- [ ] Navigation with lock badge
- [ ] "Coming in '26" messaging throughout

### Phase 3: '26 Content (Dec 1 - Dec 31)

- [ ] Write field guide articles
- [ ] Build resources directory
- [ ] Define Season 01 structure
- [ ] Create rituals schedule
- [ ] Prep marketing materials

### Phase 4: '26 Launch (Jan 1, 2026)

- [ ] Flip feature flag
- [ ] Update navigation
- [ ] Email waitlist
- [ ] Social announcements
- [ ] Monitor launch

---

_Final Architecture: Gallery + Workspace (live now), '26 (unlocks Jan 1, 2026)_
_'26 contains: Programs, Field Guide, Resources, Rituals_
_Strategy: Ship core fast, create anticipation, grow naturally_

🦬 **Buffalo Projects: Build in public. '26 unlocks January 1st.**

# Phase 1 Launch Scope - January 1st, 2025

**Date**: November 6, 2025
**Launch Strategy**: Showcase + Development LIVE on Day 1
**Connection Features**: Phase 2 (Coming Soon)

---

## 🎯 What Goes LIVE January 1st

### Core Platform: TWO MODES AVAILABLE

```
┌─────────────────────────────────────────────────────┐
│                   JANUARY 1ST LAUNCH                 │
│                                                      │
│  ✅ SHOWCASE MODE (Public)                          │
│     • Browse all projects                           │
│     • Search and filter                             │
│     • Add project (quick 2-min flow)                │
│     • University vs. Indie distinction              │
│                                                      │
│  ✅ DEVELOPMENT MODE (Workspace)                    │
│     • Full authentication                           │
│     • Create workspace projects                     │
│     • Business Model Canvas (9 fields)              │
│     • Journal with entries                          │
│     • Document manager                              │
│     • Version control & pivots                      │
│     • Publish to showcase when ready                │
│                                                      │
│  🔜 CONNECTION MODE (Phase 2)                       │
│     • Contact owner                                 │
│     • Mentor matching                               │
│     • Collaboration requests                        │
│     • Direct messaging                              │
│                                                      │
└─────────────────────────────────────────────────────┘
```

---

## 📐 Phase 1 Architecture

### Two Parallel Tracks (Both Live)

#### Track 1: SHOWCASE (Public)

**Target Users**: Anyone who wants to post their project quickly

**User Flow**:

```
1. Visit site → Browse projects
2. "I should add mine!"
3. Click [Add Project]
4. Select: University Student OR Independent Builder
5. Fill quick form (2-3 minutes)
6. Publish immediately
7. Project appears in public gallery
```

**Pages**:

- `/` - Homepage
- `/projects` - Gallery
- `/p/[slug]` - Project detail
- `/add` - Add project form
- `/about` - About page

**Features**:

- ✅ Browse all projects
- ✅ Search by keyword
- ✅ Filter by: University/Indie, Stage, Tags
- ✅ University vs. Indie badges
- ✅ GitHub import (auto-fill)
- ✅ Email to claim ownership (no full account needed)

---

#### Track 2: DEVELOPMENT (Workspace)

**Target Users**: Builders who want full tools to develop their idea

**User Flow**:

```
1. Visit site → See workspace option
2. "I want full tools to develop my idea"
3. Click [Create Workspace]
4. Signup (full account)
5. Create workspace project
6. Use BMC, journal, documents
7. Develop over weeks/months
8. Publish to showcase when ready
```

**Pages**:

- `/studio` - Dashboard
- `/studio/new` - Create workspace
- `/project/[code]` - Workspace editor
- `/profile` - User profile

**Features**:

- ✅ Full authentication (Firebase)
- ✅ Business Model Canvas (all 9 fields)
- ✅ Journal with timestamped entries
- ✅ Document upload (Firebase Storage)
- ✅ Version history & restore
- ✅ Pivot detection
- ✅ AI assist (Gemini integration)
- ✅ Auto-save (10-second debounce)
- ✅ Publish/unpublish toggle
- ✅ Links to showcase project

---

## 🎨 Homepage Design (Jan 1st)

```
┌─────────────────────────────────────────────────────┐
│                                                      │
│               Buffalo Projects 🦬                    │
│                                                      │
│        See what Buffalo is building                 │
│                                                      │
│  ┌────────────────────────────────────────────┐    │
│  │  Search projects: "AI", "healthcare"...    │    │
│  └────────────────────────────────────────────┘    │
│                                                      │
│         [Browse All Projects]                       │
│                                                      │
└─────────────────────────────────────────────────────┘

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Two Ways to Get Started:

┌──────────────────────┐  ┌──────────────────────┐
│   Quick Showcase     │  │   Full Workspace     │
│                      │  │                      │
│  📋 Add your project │  │  🛠️ Build here       │
│     in 2 minutes     │  │     with tools       │
│                      │  │                      │
│  • Simple form       │  │  • Business Model    │
│  • GitHub import     │  │  • Journal           │
│  • Public instantly  │  │  • Documents         │
│                      │  │  • Publish when ready│
│                      │  │                      │
│  [Add Project]       │  │  [Create Workspace]  │
└──────────────────────┘  └──────────────────────┘

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Recent Projects:

┌────────────┐  ┌────────────┐  ┌────────────┐
│ BuffaloAI  │  │ EV Network │  │ LocalFood  │
│            │  │            │  │            │
│ 🎓 UB      │  │ 🔨 Indie   │  │ 🎓 BSC     │
│ Building   │  │ Testing    │  │ Launched   │
└────────────┘  └────────────┘  └────────────┘

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Stats:
• 127 projects from Buffalo builders
• 89 from university students
• 38 from entrepreneurs

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Coming Soon:
🤝 Direct connections with mentors and collaborators
   (Launching late January)
```

---

## 🗺️ Complete January 1st Site Map

```
PUBLIC (No Authentication Required)
│
├─ / (Homepage)
│  ├─ Search bar (prominent)
│  ├─ Two-track explanation (Showcase vs. Workspace)
│  ├─ Recent projects
│  ├─ Stats
│  └─ "Coming Soon: Connections" banner
│
├─ /projects (Gallery)
│  ├─ All projects displayed
│  ├─ Search functionality
│  ├─ Filters:
│  │  ├─ [ ] University Projects
│  │  ├─ [ ] Independent Projects
│  │  ├─ Stage: [Dropdown]
│  │  └─ Tags: [Multi-select]
│  ├─ Sort: Recently added, Alphabetical
│  └─ Each card shows:
│     ├─ Project name
│     ├─ One-liner
│     ├─ Badge: 🎓 or 🔨
│     ├─ Stage badge
│     └─ Tags (max 3 visible)
│
├─ /p/[slug] (Project Detail)
│  ├─ Full project information:
│  │  ├─ Name, one-liner, description
│  │  ├─ Stage, tags
│  │  ├─ University or indie badge
│  │  ├─ Live link (if provided)
│  │  ├─ GitHub link (if provided)
│  │  └─ Tech stack
│  ├─ Owner info:
│  │  ├─ Name
│  │  ├─ Badge (UB Student • 2025 OR 43North Alumni)
│  │  └─ Location
│  ├─ Team members (if multiple)
│  ├─ "Looking for" section:
│  │  └─ Co-founders, Mentorship, Collaborators, etc.
│  ├─ Sidebar:
│  │  ├─ Owner profile preview
│  │  └─ Similar projects (3-4)
│  └─ CONNECTION PLACEHOLDER:
│     ┌──────────────────────────────────────┐
│     │  Want to connect with this builder? │
│     │                                      │
│     │  Direct connections launching        │
│     │  late January 2025!                  │
│     │                                      │
│     │  [Join waitlist for connections]    │
│     └──────────────────────────────────────┘
│
├─ /about
│  ├─ Mission
│  ├─ What is Buffalo Projects
│  ├─ Team
│  └─ Contact
│
└─ /resources
   └─ Buffalo ecosystem directory (existing)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

LIGHT AUTH (Add Showcase Project)
│
└─ /add (Add Project Form)
   ├─ Step 1: "I am a..."
   │  ├─ ( ) University Student
   │  └─ ( ) Independent Builder
   │
   ├─ [IF UNIVERSITY]
   │  ├─ University: [Dropdown]
   │  ├─ Graduation year: [2025]
   │  ├─ Major: [Text]
   │  └─ Faculty advisor: [Optional]
   │
   ├─ [IF INDEPENDENT]
   │  ├─ Buffalo connection: [Text]
   │  ├─ Builder type: [Dropdown]
   │  └─ Previous projects: [Optional]
   │
   ├─ Step 2: Import or Manual
   │  ├─ [Import from GitHub] → Auto-fill
   │  └─ [Enter Manually] → Form fields
   │
   ├─ Step 3: Project Details
   │  ├─ Name (required)
   │  ├─ One-liner (required)
   │  ├─ Description (required)
   │  ├─ Stage (required)
   │  ├─ Live URL (optional)
   │  ├─ GitHub URL (optional)
   │  ├─ Tags (add multiple)
   │  ├─ Tech stack (optional)
   │  └─ Team members (optional)
   │
   ├─ Step 4: Looking For
   │  ├─ □ Co-founder (specify role)
   │  ├─ □ Mentorship (specify area)
   │  ├─ □ Collaborators
   │  ├─ □ User feedback
   │  └─ □ Just showcasing
   │
   ├─ Step 5: Your Info
   │  ├─ Email (required - for ownership)
   │  ├─ Name (required)
   │  └─ Profile photo (optional)
   │
   └─ [Preview] [Publish]
      → Project goes live immediately
      → Redirect to /p/[slug]

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

FULL AUTH (Workspace Development)
│
├─ /signup
│  ├─ Email + password
│  ├─ Profile info (name, photo)
│  ├─ University/Indie selection
│  └─ Post-signup → /studio/new?onboarding=true
│
├─ /signin
│  └─ Post-signin → /studio
│
├─ /studio (Dashboard)
│  ├─ Two sections:
│  │  ├─ Showcase Projects (quick adds)
│  │  └─ Workspace Projects (full development)
│  ├─ [+ New Workspace Project]
│  └─ Connection requests placeholder
│
├─ /studio/new (Create Workspace)
│  ├─ Welcome modal (first-time)
│  ├─ Project setup form:
│  │  ├─ Name, description, stage
│  │  ├─ Tags, Buffalo affiliation
│  │  └─ University/Indie info
│  └─ [Create] → /project/[code]
│
├─ /project/[code] (Workspace Editor)
│  ├─ Tabs:
│  │  ├─ Overview
│  │  ├─ Canvas (BMC - 9 fields)
│  │  ├─ Journal (entries)
│  │  ├─ Documents (uploads)
│  │  └─ Settings
│  │
│  ├─ Canvas Tab:
│  │  ├─ All 9 BMC fields
│  │  ├─ Rich text editing
│  │  ├─ AI assist button (Gemini)
│  │  ├─ Evidence attachment
│  │  └─ Save version
│  │
│  ├─ Journal Tab:
│  │  ├─ Add entry
│  │  ├─ Markdown support
│  │  └─ Tag entries (pivot, milestone, learning)
│  │
│  ├─ Documents Tab:
│  │  ├─ Upload files
│  │  ├─ Organize folders
│  │  └─ Attach to BMC fields
│  │
│  └─ Settings Tab:
│     ├─ Project details
│     ├─ Privacy: Public/Private toggle
│     ├─ Publishing:
│     │  ├─ [ ] Publish to showcase
│     │  ├─ Custom slug
│     │  ├─ External link
│     │  └─ What gets published
│     └─ Delete project
│
├─ /profile (Your Profile)
│  ├─ Edit profile info
│  ├─ Your projects (showcase + workspace)
│  └─ University/Indie badge
│
└─ /profile/[userId] (Other User - View Only)
   ├─ Public profile info
   ├─ Their projects
   └─ CONNECTION PLACEHOLDER
      "Direct connections coming late January!"
```

---

## 🎯 What's NOT in Phase 1

### Connection Features (Phase 2 - Late January):

```
🔜 Contact owner button
🔜 Mentor dashboard
🔜 Collaboration requests
🔜 Direct messaging
🔜 Email notifications for inquiries
🔜 Mentor matching
```

**Instead, Phase 1 has**:

- Placeholder messaging: "Connections launching soon"
- Email capture for connections waitlist
- Projects display "Looking for" info (visible but not actionable yet)

### Advanced Features (Phase 3+):

```
🔜 Educator cohorts
🔜 Groups management
🔜 Advanced analytics
🔜 Event calendar
🔜 Collections/lists
```

---

## 🎨 "Coming Soon" Messaging Strategy

### On Project Detail Pages:

```
┌──────────────────────────────────────────┐
│  Interested in this project?             │
├──────────────────────────────────────────┤
│                                          │
│  Direct connections with builders        │
│  launching late January 2025!            │
│                                          │
│  You'll be able to:                      │
│  • Contact project owners                │
│  • Offer mentorship                      │
│  • Propose collaboration                 │
│  • Find co-founders                      │
│                                          │
│  [Get notified when connections launch]  │
│                                          │
└──────────────────────────────────────────┘
```

### On Homepage:

```
🤝 Direct Connections - Coming Late January

Connect with project owners for mentorship,
collaboration, or co-founding opportunities.

[Join waitlist]
```

### In Navigation:

```
A subtle banner at top:
"New: Connections launching January 20th! [Learn more]"
```

---

## 📊 Phase 1 Success Metrics

### Showcase Track:

- **Goal**: 50 projects added by end of January
- **Metric**: Time to publish (target: <3 minutes average)
- **Quality**: 80% include live link or GitHub

### Development Track:

- **Goal**: 20 workspace accounts created
- **Metric**: BMC completion rate (target: 40% of accounts)
- **Quality**: 5+ journal entries average

### Engagement:

- **Goal**: 2,000 unique visitors in January
- **Metric**: Search usage (target: 60% of visits)
- **Quality**: Average 3 projects viewed per visit

---

## 🛠️ Technical Implementation Plan

### Week 1-2 (Now - Nov 20):

**Showcase Track**:

- [ ] Homepage with search
- [ ] Gallery with filters
- [ ] Project detail page template
- [ ] Add project form (university vs indie)
- [ ] GitHub import integration

**Development Track**:

- [ ] Signup/signin flow
- [ ] Studio dashboard
- [ ] Workspace editor shell
- [ ] BMC field implementation

### Week 3-4 (Nov 21 - Dec 5):

**Showcase Track**:

- [ ] Mobile responsive
- [ ] SEO optimization
- [ ] Search functionality
- [ ] Filter logic

**Development Track**:

- [ ] Journal implementation
- [ ] Document uploads
- [ ] Version control
- [ ] Pivot detection
- [ ] AI assist (Gemini)

### Week 5-6 (Dec 6-20):

**Polish**:

- [ ] UI/UX refinement
- [ ] Performance optimization
- [ ] Cross-browser testing
- [ ] Accessibility audit

**Connections Prep**:

- [ ] Connection waitlist system
- [ ] "Coming Soon" banners
- [ ] Email capture forms

### Week 7-8 (Dec 21 - Jan 1):

**Launch Prep**:

- [ ] Final testing
- [ ] Content preparation
- [ ] Launch materials
- [ ] Monitoring setup

**Phase 2 Start**:

- [ ] Begin connection features development
- [ ] Target: Late January launch

---

## 🎯 User Journeys (Phase 1)

### Journey 1: Quick Showcase User

```
1. Hears about Buffalo Projects
2. Visits homepage
3. Clicks [Add Project]
4. Selects "University Student" (UB, CS, 2025)
5. Pastes GitHub URL → Auto-fills
6. Adds one-liner and tags
7. Checks "Looking for: Mentorship"
8. Enters email
9. [Publish]
10. Project live at /p/bufallo-weather-app
11. Shares link with friends
```

**Time: 2-3 minutes**

---

### Journey 2: Workspace Developer

```
1. Visits homepage
2. Sees "Full Workspace" option
3. Clicks [Create Workspace]
4. Signs up (email + password)
5. Welcome modal appears
6. Creates workspace project
7. Fills out BMC over 2 weeks:
   - Customer segments
   - Value propositions
   - Revenue streams
8. Journals pivots and learnings
9. Uploads evidence documents
10. After month: Settings → Publish toggle
11. Project appears in public gallery
12. Links back to workspace for updates
```

**Time: Weeks/months of development**

---

### Journey 3: Browser

```
1. Googles "Buffalo startups"
2. Finds Buffalo Projects
3. Browses gallery
4. Filters: "University Projects" + "AI" tag
5. Finds interesting project
6. Views project detail page
7. Sees "Looking for: Co-founder"
8. Sees "Connections coming soon" banner
9. [Join waitlist for connections]
10. Gets notified when Phase 2 launches
```

**Time: 5-10 minutes browsing**

---

## 🎓 Key Insights

`★ Insight ─────────────────────────────────────`
**Two Speeds, One Platform**: By launching both Showcase (2-minute add) and Workspace (deep development) on Day 1, we serve the full spectrum:

- **Quick showcase**: For those who just want visibility
- **Full workspace**: For those who want to build seriously

Most platforms force everyone through the same funnel. We let users choose their commitment level from Day 1.
`─────────────────────────────────────────────────`

`★ Insight ─────────────────────────────────────`
**"Coming Soon" as Feature**: By showing connection features as "launching soon" with waitlist, we:

1. Validate demand (who joins waitlist?)
2. Build anticipation (creates return visits)
3. Launch faster (don't block on connections)
4. Set expectations (users know it's coming)

The placeholder becomes a marketing tool.
`─────────────────────────────────────────────────`

---

## ✅ Launch Day Checklist (January 1st)

### Morning (12am - 8am):

- [ ] Deploy final build
- [ ] Verify all routes working
- [ ] Test showcase add flow
- [ ] Test workspace creation
- [ ] Monitor error logs

### Launch (8am - 12pm):

- [ ] Post in Buffalo tech groups
- [ ] Email committed builders (have 10-20 ready)
- [ ] Personal social media shares
- [ ] Partner announcements

### Afternoon (12pm - 6pm):

- [ ] Respond to questions
- [ ] Fix any bugs immediately
- [ ] Feature interesting projects
- [ ] Encourage more submissions

### Evening (6pm - 11pm):

- [ ] Review analytics
- [ ] Celebrate! 🎉
- [ ] Plan week 2 improvements

**Goal**: 30 projects live by end of day

---

_Phase 1 Launch: Showcase + Development, both live_
_Connection features: Phase 2, late January_
_Strategy: Ship complete value, iterate fast_

🦬 **Buffalo Projects: Where Buffalo builders showcase and develop their projects.**

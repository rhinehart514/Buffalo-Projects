# Buffalo Projects - Complete Platform Topology

**Date**: November 6, 2025
**Status**: Pre-Launch (Jan 1st Target)
**Philosophy**: Community First, Tools Second

---

## 🗺️ Complete Site Map

```
Buffalo Projects
│
├── 🏠 Homepage (/)
│   ├── Hero with mission
│   ├── Countdown to Jan 1st (community launch)
│   ├── Waitlist signup
│   ├── Available now: Resources + Workspace
│   └── About Buffalo ecosystem
│
├── 🤝 COMMUNITY SECTION (Launches Jan 1st)
│   │
│   ├── /community OR /projects
│   │   ├── Browse all projects (gallery view)
│   │   ├── Search bar
│   │   ├── Filters:
│   │   │   ├── Stage (Idea, Building, Testing, Launched)
│   │   │   ├── Tags (AI, SaaS, Hardware, etc.)
│   │   │   └── Buffalo-affiliated only
│   │   ├── Sort options:
│   │   │   ├── Recently added
│   │   │   ├── Recently updated
│   │   │   ├── Most commented
│   │   │   └── Alphabetical
│   │   └── CTAs:
│   │       ├── [Add your project] (primary)
│   │       └── [Create workspace] (secondary)
│   │
│   ├── /community/[slug] OR /p/[slug]
│   │   ├── Project detail page
│   │   ├── Project info:
│   │   │   ├── Name, one-liner, description
│   │   │   ├── Stage badge
│   │   │   ├── Tags
│   │   │   ├── Buffalo-affiliated badge
│   │   │   ├── Owner profile link
│   │   │   └── Links:
│   │   │       ├── Live site (if available)
│   │   │       ├── GitHub repo (if available)
│   │   │       └── Related workspace (if applicable)
│   │   ├── Comments section:
│   │   │   ├── Leave feedback
│   │   │   ├── @mentions
│   │   │   ├── Markdown support
│   │   │   └── Edit/delete own comments
│   │   └── Sidebar:
│   │       ├── Contact owner
│   │       ├── Similar projects
│   │       └── Project stats
│   │
│   ├── /showcase/new (Quick Add Project)
│   │   ├── Import options:
│   │   │   ├── [📋 Manual Entry]
│   │   │   ├── [🔗 Import from URL]
│   │   │   └── [💻 Import from GitHub]
│   │   ├── Form fields:
│   │   │   ├── Project name *
│   │   │   ├── One-line pitch *
│   │   │   ├── Description *
│   │   │   ├── Stage *
│   │   │   ├── Live URL
│   │   │   ├── GitHub URL
│   │   │   ├── Tags
│   │   │   └── Buffalo connection
│   │   ├── Preview panel
│   │   └── [Publish to Community]
│   │
│   └── /showcase/[id]/edit
│       └── Edit your showcase project
│
├── 🛠️ WORKSPACE SECTION (Available Now)
│   │
│   ├── /studio (My Projects Dashboard)
│   │   ├── List of your workspace projects
│   │   ├── Private + Public tabs
│   │   ├── [+ New Project] CTA
│   │   ├── Quick stats per project:
│   │   │   ├── Last edited
│   │   │   ├── Version count
│   │   │   ├── Pivot count
│   │   │   └── Public/private status
│   │   └── Quick actions:
│   │       ├── Edit project
│   │       ├── Publish/unpublish
│   │       └── Delete
│   │
│   ├── /studio/new (Create Workspace Project)
│   │   ├── Welcome modal (first-time users)
│   │   ├── Project setup form:
│   │   │   ├── Project name *
│   │   │   ├── Description
│   │   │   ├── Stage *
│   │   │   ├── Tags
│   │   │   └── Buffalo affiliation toggle
│   │   ├── Preview panel
│   │   └── [Create project] → Go to workspace editor
│   │
│   ├── /project/[code] (Workspace Editor)
│   │   ├── Top nav:
│   │   │   ├── Project name
│   │   │   ├── BUF-XXXX code
│   │   │   ├── Tabs:
│   │   │   │   ├── Overview
│   │   │   │   ├── Canvas (BMC)
│   │   │   │   ├── Journal
│   │   │   │   ├── Documents
│   │   │   │   └── Settings
│   │   │   ├── Auto-save indicator
│   │   │   └── Actions:
│   │   │       ├── Preview public page
│   │   │       ├── Publish toggle
│   │   │       └── Share with collaborators
│   │   │
│   │   ├── Overview Tab:
│   │   │   ├── Project summary
│   │   │   ├── Quick edit: name, description, stage
│   │   │   ├── Pivot timeline
│   │   │   └── Recent activity
│   │   │
│   │   ├── Canvas Tab (Business Model Canvas):
│   │   │   ├── 9 BMC fields:
│   │   │   │   ├── Customer Segments
│   │   │   │   ├── Value Propositions
│   │   │   │   ├── Channels
│   │   │   │   ├── Customer Relationships
│   │   │   │   ├── Revenue Streams
│   │   │   │   ├── Key Resources
│   │   │   │   ├── Key Activities
│   │   │   │   ├── Key Partners
│   │   │   │   └── Cost Structure
│   │   │   ├── Each field:
│   │   │   │   ├── Rich text editor
│   │   │   │   ├── AI assist button (Gemini)
│   │   │   │   ├── Attach evidence
│   │   │   │   └── Version history
│   │   │   └── Canvas actions:
│   │   │       ├── Save version
│   │   │       ├── Restore version
│   │   │       └── Export PDF
│   │   │
│   │   ├── Journal Tab:
│   │   │   ├── Timestamped entries
│   │   │   ├── Add new entry
│   │   │   ├── Markdown support
│   │   │   └── Tag entries (milestone, pivot, learning)
│   │   │
│   │   ├── Documents Tab:
│   │   │   ├── Upload files (Firebase Storage)
│   │   │   ├── Organize by folder
│   │   │   ├── Preview PDFs/images
│   │   │   └── Attach to BMC fields
│   │   │
│   │   └── Settings Tab:
│   │       ├── Project details
│   │       ├── Privacy settings
│   │       ├── Publishing options:
│   │       │   ├── Make public/private
│   │       │   ├── Custom slug
│   │       │   ├── External link
│   │       │   └── What gets published
│   │       ├── Collaborators (future)
│   │       └── Delete project
│   │
│   ├── /local (Offline/Code-Only Access)
│   │   ├── localStorage-only workspaces
│   │   ├── No Firebase sync
│   │   ├── Export/import JSON
│   │   └── "Upgrade to account" CTA
│   │
│   └── /project/[code]/review (Review Mode - Future)
│       ├── Read-only workspace view
│       ├── For mentors/collaborators
│       └── Comment on specific sections
│
├── 📚 RESOURCES (Available Now)
│   │
│   └── /resources
│       ├── Curated Buffalo ecosystem directory
│       ├── Categories:
│       │   ├── 💰 Funding (43North, Launch NY, grants)
│       │   ├── 🎓 Education (UB, Insyte, workshops)
│       │   ├── 🏢 Workspace (CoWork, Z80 Labs)
│       │   ├── 🤝 Networking (meetups, events)
│       │   └── 🚀 Accelerators (local programs)
│       ├── Search/filter
│       └── Submit new resource form
│
├── 🎓 MENTOR SECTION (For Mentors Only)
│   │
│   ├── /mentor
│   │   ├── Curated feed of public projects
│   │   ├── Filters:
│   │   │   ├── Stage
│   │   │   ├── Tags
│   │   │   ├── "Seeking help" flag
│   │   │   ├── Buffalo-affiliated
│   │   │   └── Recently updated
│   │   ├── Shortlist feature
│   │   └── Quick feedback actions
│   │
│   └── /mentor/shortlist
│       └── Projects you're tracking/advising
│
├── 👥 PROFILE SECTION (Authenticated)
│   │
│   ├── /profile (Your Profile)
│   │   ├── Public profile info:
│   │   │   ├── Name, photo, bio
│   │   │   ├── Buffalo connection
│   │   │   ├── Builder experience
│   │   │   └── Links (website, GitHub, LinkedIn)
│   │   ├── Your projects:
│   │   │   ├── Published workspaces
│   │   │   └── Showcase projects
│   │   ├── Activity:
│   │   │   ├── Comments left
│   │   │   ├── Projects following
│   │   │   └── Connections made
│   │   └── Settings:
│   │       ├── Edit profile
│   │       ├── Notification preferences
│   │       └── Account settings
│   │
│   ├── /profile/[userId] (Other User's Profile)
│   │   ├── Public profile view
│   │   ├── Their projects
│   │   ├── [Send message] (future)
│   │   └── [Follow] (future)
│   │
│   └── /settings
│       ├── Account settings
│       ├── Email preferences
│       ├── Privacy settings
│       └── Delete account
│
├── 🔔 NOTIFICATIONS (Authenticated)
│   │
│   ├── /notifications
│   │   ├── List of all notifications
│   │   ├── Types:
│   │   │   ├── New comment on your project
│   │   │   ├── @mention in comment
│   │   │   ├── Response to your comment
│   │   │   └── Intro request (future)
│   │   ├── Mark as read/unread
│   │   └── Mark all as read
│   │
│   └── Notification dropdown (in nav)
│       ├── Last 10 notifications
│       ├── Unread badge count
│       └── [View all]
│
├── 🔐 AUTHENTICATION
│   │
│   ├── /signup
│   │   ├── Email + password
│   │   ├── Profile info:
│   │   │   ├── Name
│   │   │   ├── Buffalo connection
│   │   │   └── Builder experience
│   │   ├── Post-signup → /studio/new?onboarding=true
│   │   └── Welcome modal with platform intro
│   │
│   ├── /signin
│   │   ├── Email + password
│   │   ├── Post-signin → /studio
│   │   └── [Forgot password?]
│   │
│   └── /reset-password
│       └── Firebase password reset flow
│
├── 📖 ABOUT & INFO
│   │
│   ├── /about
│   │   ├── Mission & story
│   │   ├── Why Buffalo Projects exists
│   │   ├── Team
│   │   └── Contact
│   │
│   ├── /support
│   │   ├── FAQ
│   │   ├── How to use the platform
│   │   ├── Contact support
│   │   └── Report issue
│   │
│   └── /privacy & /terms
│       └── Legal pages
│
├── ⏰ PRE-LAUNCH (Before Jan 1st)
│   │
│   ├── /waitlist
│   │   ├── Signup form
│   │   ├── Email capture
│   │   └── Share/referral link
│   │
│   └── /waitlist/thanks
│       ├── Confirmation message
│       ├── Social share buttons
│       └── Referral link
│
└── 🔮 FUTURE FEATURES (Post-Launch)
    │
    ├── /groups (Educator Cohorts)
    │   ├── Create/manage cohorts
    │   ├── Student projects
    │   ├── Assignments
    │   └── Grading/feedback
    │
    ├── /messages (DMs)
    │   ├── Direct messaging
    │   ├── Conversations list
    │   └── Message threads
    │
    ├── /events (Community Calendar)
    │   ├── Buffalo entrepreneurship events
    │   ├── Meetups, workshops, pitch nights
    │   └── RSVP functionality
    │
    └── /collections (Curated Lists)
        ├── User-created project collections
        ├── "Projects to watch"
        └── Thematic groupings
```

---

## 🎨 User Experience Flows

### Flow 1: First-Time Visitor (Before Jan 1st)

```
1. Land on homepage
   └─ See: "Buffalo's builder community launches Jan 1st"
   └─ Countdown timer

2. Options:
   a) Join waitlist
      └─ /waitlist → Email signup → Confirmation

   b) Explore resources
      └─ /resources → Browse Buffalo ecosystem

   c) Create workspace
      └─ /signup → Account creation → /studio/new
```

### Flow 2: First-Time Visitor (After Jan 1st)

```
1. Land on homepage
   └─ See: "See what Buffalo is building"
   └─ Featured community projects

2. Primary path: Browse community
   └─ /community → See all projects
   └─ Click project → /p/[slug] → Project detail
   └─ Options:
      ├─ Leave comment (requires signin)
      ├─ Contact owner
      └─ View similar projects

3. Secondary path: Add project
   └─ [Add your project] button
   └─ Two options:
      a) Quick showcase
         └─ /showcase/new → Simple form → Published

      b) Full workspace
         └─ /signup → /studio/new → Build over time
```

### Flow 3: Builder Adding Showcase Project

```
1. Click "Add your project" anywhere

2. /showcase/new → Choose import method:
   a) GitHub URL
      └─ Paste URL → Auto-fill form → Preview → Publish

   b) Domain URL
      └─ Paste URL → Scrape data → Fill form → Publish

   c) Manual entry
      └─ Fill form → Preview → Publish

3. Project published to /p/[slug]

4. Optional: "Want to develop this further?"
   └─ Upgrade to workspace → /studio/new
   └─ Links showcase to workspace project
```

### Flow 4: Builder Creating Workspace Project

```
1. /signup → Create account

2. Redirect to /studio/new?onboarding=true
   └─ Welcome modal appears
   └─ Explains: Build in public, auto-save, publish when ready

3. Fill project creation form:
   └─ Name, description, stage, tags, Buffalo affiliation

4. Click "Create project"
   └─ Generates BUF-XXXX code
   └─ Navigate to /project/[code]

5. Workspace editor:
   └─ Tabs: Overview | Canvas | Journal | Documents | Settings
   └─ Start with Overview tab
   └─ Guide: "Let's fill out your Business Model Canvas"

6. Fill BMC fields over time:
   └─ Auto-save every 10 seconds
   └─ Attach evidence
   └─ Use AI assist (Gemini)

7. Add journal entries:
   └─ Document learnings, pivots, milestones

8. When ready:
   └─ Settings → Publish toggle
   └─ Customize slug, external link
   └─ Appears in /community gallery
```

### Flow 5: Mentor Reviewing Projects

```
1. Sign in with mentor account

2. Navigate to /mentor
   └─ See curated feed of public projects

3. Filter projects:
   └─ Stage, tags, "seeking help", Buffalo-affiliated

4. Click project → /p/[slug]

5. Review project details

6. Leave feedback:
   └─ Comment with specific suggestions
   └─ @mention owner for notification

7. Optional: Add to shortlist
   └─ Track this project long-term
   └─ /mentor/shortlist
```

### Flow 6: Community Member Connecting

```
1. Browse /community

2. Find interesting project

3. Click project → /p/[slug]

4. Actions available:
   a) Leave comment
   b) Click owner profile → /profile/[userId]
   c) See similar projects
   d) Share project link

5. If want to connect:
   └─ Leave comment: "Love this! I'm working on X. Want to connect?"
   └─ Owner gets notification
   └─ Owner can reply or view your profile

6. Future: Direct message
   └─ [Send message] button → /messages
```

---

## 🎯 Information Architecture Principles

### 1. **Progressive Disclosure**

- Homepage: High-level (community, resources, workspace)
- Gallery: Medium-level (browse, filter, search)
- Project page: Deep-level (full details, comments)

### 2. **Clear Mental Models**

**Community** = Discover + Showcase

- Browse what others built
- Add your own project
- Connect via comments

**Workspace** = Build + Develop

- Private project development
- Business Model Canvas tools
- Publish when ready

**Resources** = Learn + Connect

- Buffalo ecosystem directory
- Funding, education, workspace, networking

### 3. **Hierarchy of Actions**

**Primary (Most Common)**:

- Browse community projects
- Add/showcase project
- Create workspace
- Leave comment

**Secondary (Frequent)**:

- Search/filter projects
- View profile
- Access resources
- Edit project

**Tertiary (Occasional)**:

- Manage notifications
- Update profile
- Workspace settings
- Delete project

### 4. **Entry Points**

**Public (No Auth)**:

- Homepage → Community gallery
- Homepage → Resources directory
- Homepage → About

**Light Auth (Email Only)**:

- Quick showcase submission
- Commenting on projects
- Basic profile

**Full Auth (Account)**:

- Workspace creation
- Mentor mode
- Notifications
- Groups (future)

---

## 🎨 UI/UX Design System

### Typography Hierarchy

```
H1: 48px - Page titles (Homepage hero)
H2: 36px - Section titles (Gallery, Resources)
H3: 24px - Card titles (Project cards)
H4: 18px - Sub-sections (BMC field labels)
Body: 15px - All body text (YC/SF standard)
Small: 13px - Helper text, labels
Tiny: 11px - Captions, metadata
```

### Color System

```css
/* Base */
--background: #000000 (pure black) --foreground: #ffffff (pure white)
  /* Muted */ --muted: #fafafa10 (10% white) --muted-foreground: #ffffff60
  (60% white) /* Borders */ --border: #ffffff10 (subtle)
  --border-hover: #ffffff25 (on hover) /* Accents */ --primary: #3b82f6
  (blue - CTAs) --secondary: #ffffff15 (ghost buttons) --destructive: #ef4444
  (red - delete) --success: #10b981 (green - published) /* Buffalo Brand */
  --buffalo-orange: #ff6b35 (accents) --buffalo-blue: #004e89 (links);
```

### Component Library

**Buttons**:

- Primary: Blue fill, white text
- Secondary: Transparent, white border
- Ghost: Transparent, hover state
- Destructive: Red fill, white text

**Cards**:

- Default: Border, subtle background
- Elevated: Shadow, more background
- Interactive: Hover lift animation

**Inputs**:

- Text input: Border, focus ring
- Textarea: Auto-resize
- Select: Custom dropdown
- Switch: Toggle with animation

**Badges**:

- Stage: Colored (Idea=blue, Building=yellow, etc.)
- Tags: Gray with hover
- Status: Green (published), gray (draft)

### Layout System

**Grid**:

- Max width: 1280px (desktop)
- Padding: 24px (mobile), 48px (desktop)
- Columns: 12-column grid system

**Spacing Scale**:

```
4px   (tight)
8px   (compact)
16px  (base)
24px  (comfortable)
32px  (spacious)
48px  (loose)
64px  (relaxed)
96px  (airy)
```

**Breakpoints**:

```
sm: 640px   (mobile)
md: 768px   (tablet)
lg: 1024px  (laptop)
xl: 1280px  (desktop)
```

---

## 🧭 Navigation Structure

### Global Navigation (All Pages)

**Unauthenticated**:

```
Logo | Community | Resources | About | [Sign In] [Get Started]
```

**Authenticated (Non-Mentor)**:

```
Logo | Community | My Studio | Resources | About | [+ New] [🔔] [Avatar Menu]
```

**Authenticated (Mentor)**:

```
Logo | Community | Mentor | My Studio | Resources | [+ New] [🔔] [Avatar Menu]
```

### Avatar Menu Dropdown:

- Profile
- Settings
- Notifications
- ───────
- Sign Out

### Mobile Navigation:

- Hamburger menu
- Slide-out drawer
- Same items as desktop
- Bottom sheet for quick actions

---

## 📱 Responsive Behavior

### Homepage:

- Desktop: Side-by-side hero + countdown
- Mobile: Stacked, countdown prioritized

### Community Gallery:

- Desktop: 3-column grid
- Tablet: 2-column grid
- Mobile: 1-column stack

### Project Detail:

- Desktop: Content + sidebar
- Mobile: Stacked, sidebar becomes accordion

### Workspace Editor:

- Desktop: Full BMC grid (3×3)
- Mobile: Vertical stack, collapsible fields

---

## 🔄 State Management

### Client State (Zustand):

```typescript
// Auth state
authStore: {
  (user, loading, signIn, signUp, signOut);
}

// Workspace state
workspaceStore: {
  (workspace, bmcData, journal, autosave);
}

// UI state
uiStore: {
  (sidebarOpen, mobileMenuOpen, currentTab, notifications);
}
```

### Server State (React Query):

```typescript
// Public projects
usePublicProjects();
useProjectBySlug(slug);

// Comments
useComments(projectId);
useAddComment();

// Resources
useResources();

// User profiles
useUserProfile(userId);
```

### URL State (Next.js):

```typescript
// Search params
/community?search=AI&stage=launched&tags=saas,climate

// Dynamic routes
/p/[slug]
/project/[code]
/profile/[userId]
```

---

## 🎓 Key Insights

`★ Insight ─────────────────────────────────────`
**Dual-Track Architecture**: The platform has two parallel tracks—Community (lightweight, showcase) and Workspace (full-featured, develop). Most users will only use Community. Power users graduate to Workspace. This separation keeps the core experience simple while offering depth for those who want it.

**Entry Point Flexibility**: Users can enter through multiple paths:

- Browse community (no signup)
- Quick showcase (light signup)
- Full workspace (account required)
  This progressive auth reduces friction while maintaining quality.

**Post-Jan-1st Activation**: The countdown creates a forcing function. Everything builds to January 1st when Community launches. This gives us time to polish, build anticipation, and ensure the ecosystem (Resources, Workspace) is solid before the flood.
`─────────────────────────────────────────────────`

---

## ✅ Platform Readiness Checklist

### Before December 1st (Countdown Phase):

- [ ] Homepage with countdown
- [ ] Waitlist system
- [ ] Email confirmation flow
- [ ] Referral link system
- [ ] Social share functionality

### December 1-31st (Pre-Launch):

- [ ] Waitlist email campaign
- [ ] Social media countdown posts
- [ ] Partner outreach (UB, 43North, etc.)
- [ ] Polish existing features
- [ ] Performance optimization

### January 1st (Launch):

- [ ] Remove countdown
- [ ] Activate /community gallery
- [ ] Launch showcase/import flow
- [ ] Email all waitlist members
- [ ] Press release
- [ ] Social announcement

### January 2-31st (Post-Launch):

- [ ] Monitor first projects
- [ ] Respond to all feedback
- [ ] Feature interesting projects
- [ ] Fix bugs quickly
- [ ] Iterate based on usage

---

_This topology represents the complete vision for Buffalo Projects as a community-first platform with optional workspace tools._

**Next Step**: Implement countdown homepage and waitlist system to begin the journey to January 1st launch. 🦬

# Information Architecture - Current State Map

## Site Structure Overview

```
Buffalo Projects
├── 🏠 Homepage (/)
│
├── 🔓 Public Routes (/)
│   ├── /projects - Projects Gallery
│   ├── /p/[slug] - Public Project Detail
│   ├── /resources - Resources Directory
│   ├── /about - About Page
│   ├── /support - Support/Help
│   ├── /search - Search Results
│   ├── /collections - Project Collections
│   ├── /collections/[slug] - Collection Detail
│   ├── /digest/[id] - Group Digest (Public)
│   ├── /coc - Code of Conduct
│   ├── /design-system - Design System Demo
│   └── /home - Alternative Home (?)
│
├── 🔐 Studio (Authenticated)
│   ├── /studio - Workspace Editor
│   ├── /studio/new - Create New Project
│   ├── /local - Local/Offline Workspaces
│   ├── /mentor - Mentor Feed
│   ├── /profile - User Profile
│   └── /groups - Group Management
│       ├── /groups/[id] - Group Detail
│       ├── /groups/[id]/overview - Group Overview
│       └── /groups/[id]/digest - Group Digest
│
├── 🔑 Auth
│   ├── /signin - Sign In
│   └── /signup - Sign Up
│
└── 🧪 Demo/Dev (Should these exist?)
    ├── /coming-soon - Coming Soon Page
    ├── /openai-demo - OpenAI Demo
    ├── /unified-demo - Unified Demo
    └── /project/[id] - Legacy Project Routes?
        ├── /project/[id] - Project Detail (Legacy?)
        └── /project/[id]/review - Review Page (Legacy?)
```

## Issues & Questions Identified

### 🔴 Critical Issues

1. **Duplicate Routes**
   - `/` vs `/home` - Which is the real homepage?
   - `/studio` vs `/project/[id]` - Legacy project routes?
   - `/digest/[id]` vs `/groups/[id]/digest` - Public vs private digests?

2. **Unclear Boundaries**
   - Should `/collections` be public or authenticated?
   - Is `/search` independent or integrated into other pages?
   - What's the difference between Studio and Local workspaces?

3. **Demo Routes in Production**
   - `/openai-demo`
   - `/unified-demo`
   - `/design-system`
   - `/coming-soon`
   - Should these exist in production?

### 🟡 Structural Questions

1. **Authentication Flow**
   - Where does user land after signup?
   - Where does user land after signin?
   - Can users access workspace without auth?

2. **Primary User Paths**
   - New user → First project?
   - Returning user → Where?
   - Mentor → Feed vs Projects?

3. **Navigation Hierarchy**
   - Top nav shows: Projects, Resources, About
   - But Studio, Mentor, Groups, Local not visible
   - How do users discover authenticated features?

4. **Workspace Access**
   - `/studio` - Is this the project list or editor?
   - `/studio/new` - Create new
   - `/local` - Offline mode
   - Where's the "My Projects" list?

### 🟢 Well-Structured Areas

1. **Public Discovery**
   - `/projects` → `/p/[slug]` (clear)
   - `/resources` (standalone)
   - `/about` (standalone)

2. **Auth Flow**
   - `/signin` and `/signup` (clear)

3. **Group Management**
   - `/groups` → `/groups/[id]` → sub-pages (good hierarchy)

---

## Recommended IA Improvements

### Priority 1: Clarify Core Paths

**Issue**: Unclear primary workspace entry point

**Current**:

- `/studio` - Workspace editor?
- `/local` - Local workspaces?
- `/project/[id]` - Individual project?

**Proposed**:

```
/studio
├── / (list of my projects)
├── /new (create new)
├── /[id] (edit project)
└── /[id]/review (review mode)

/local (offline-only mode)
└── Same structure as /studio
```

### Priority 2: Remove Demo Routes

**Action**: Move to development-only

- `/openai-demo` → Remove or hide behind flag
- `/unified-demo` → Remove or hide behind flag
- `/design-system` → Move to docs or dev-only
- `/coming-soon` → Remove if not needed

### Priority 3: Consolidate Duplicate Routes

**Issue**: `/` vs `/home`

**Recommendation**:

- Keep `/` as homepage
- Remove `/home` or redirect to `/`

**Issue**: Public vs Private Digests

**Recommendation**:

- `/groups/[id]/digest` - Authenticated group members
- `/digest/[id]` - Public share link
- OR consolidate to single route with permission check

### Priority 4: Clarify Navigation

**Current Top Nav**: Projects, Resources, About

**Missing**: Studio, Mentor, Profile (hidden until login?)

**Proposed**:

```
Unauthenticated:
- Projects
- Resources
- About
- [Get Started] [Sign In]

Authenticated:
- Projects (public gallery)
- Studio (my workspace)
- Mentor (if isMentor)
- Resources
- [Avatar Menu]
  - Profile
  - Settings
  - Groups
  - Sign Out
```

---

## User Journey Analysis Needed

Let's map out the key user flows:

1. **New Visitor Journey**
   - Lands on homepage
   - Explores projects
   - Decides to build
   - Signs up
   - Creates first project
   - [WHERE DO THEY GO?]

2. **Returning Builder Journey**
   - Signs in
   - [WHERE DO THEY LAND?]
   - Wants to continue project
   - [HOW DO THEY FIND IT?]

3. **Mentor Journey**
   - Signs in
   - Goes to mentor feed
   - Reviews projects
   - Leaves feedback

4. **Offline Builder Journey**
   - Wants to build without account
   - [HOW DO THEY DISCOVER /local?]
   - Works offline
   - Decides to sync
   - [WHAT'S THE FLOW?]

---

## Next Steps

1. [ ] User flow mapping workshop
2. [ ] Navigation structure decision
3. [ ] Route consolidation plan
4. [ ] Demo route removal
5. [ ] Post-auth landing page decision
6. [ ] Workspace structure finalization

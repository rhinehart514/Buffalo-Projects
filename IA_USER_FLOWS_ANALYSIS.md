# Information Architecture - User Flow Analysis

## Current Flow Observations

### 🏠 Homepage Analysis

**Primary CTAs**:

1. "Start building" → `/local`
2. "See projects" → `/projects`
3. "Get Started" (header) → (unknown destination)
4. "Sign In" (header) → `/signin`

**Key Finding**: Homepage pushes users to `/local` (offline mode) rather than authenticated workspace

---

## Critical IA Issues Identified

### Issue #1: Confusing Entry Point

**Problem**: "Start building" takes users to `/local` (offline), not `/studio` (authenticated)

**User Confusion**:

- New users click "Start building" expecting to create an account
- Instead, they're in offline mode without realizing it
- No clear path to understand sync vs local

**Recommendation**:

```
"Start building" → Check auth state
  - If authenticated: → /studio/new
  - If not: → /signup with redirect to /studio/new

"Try without account" → /local (secondary CTA)
```

---

### Issue #2: Missing "My Projects" Navigation

**Problem**: No clear way for authenticated users to see their projects

**Current Structure**:

- `/studio` - Is this an editor or a list?
- `/local` - Local projects list
- Where's "My Projects" in the nav?

**Recommendation**:

```
Add to authenticated nav:
- "My Studio" or "My Projects" → /studio (project list)
- "Projects" (public gallery) → /projects (keep existing)
```

---

### Issue #3: Unclear Workspace Model

**Problem**: Users don't understand the difference between Studio, Local, and Projects

**Mental Model Confusion**:

- "Projects" = Public gallery? Or my projects?
- "Studio" = Editor? Or workspace?
- "Local" = What's this for?

**Recommendation**:
Clear terminology:

- **Public Projects** (`/projects`) - Browse community
- **My Workspace** (`/studio`) - My private/public projects
- **Offline Mode** (`/local`) - Work without internet (advanced feature)

---

### Issue #4: Post-Auth Landing Unclear

**Problem**: Where do users go after signup/signin?

**Test Needed**:

- Signup → Where?
- Signin → Where?
- Should land on project list or create new project?

**Recommendation**:

```
After Signup:
  - Has no projects → /studio/new (onboarding)
  - Has projects → /studio (project list)

After Signin:
  - Has active project → /studio/[last-edited-id]
  - No recent activity → /studio (project list)
```

---

### Issue #5: Hidden Features

**Problem**: Key features not discoverable in navigation

**Missing from Nav**:

- Studio/Workspace (only after auth?)
- Mentor feed (only if isMentor?)
- Groups (completely hidden?)
- Local mode (discoverable how?)

**Recommendation**:

```
Authenticated Navigation:
┌─────────────────────────────────────────────┐
│ Buffalo Projects                            │
├─────────────────────────────────────────────┤
│ Discover     My Studio     Resources  About │
│   ↓                                          │
│ /projects                                    │
└─────────────────────────────────────────────┘

Avatar Menu:
- My Workspace (/studio)
- Profile (/profile)
- Mentor Feed (/mentor) [if isMentor]
- Groups (/groups)
- Settings
- Sign Out
```

---

## Proposed IA Restructure

### Clear Mental Model

```
PUBLIC SPACE (Discovery)
├── Home (/) - Landing
├── Discover (/projects) - Browse all public projects
├── Resources (/resources) - Buffalo ecosystem
└── About (/about) - Platform info

PERSONAL SPACE (Creation)
├── My Workspace (/studio)
│   ├── Projects List (/)
│   ├── Create New (/new)
│   ├── Edit Project (/[id])
│   └── Review Mode (/[id]/review)
│
└── Profile (/profile)
    ├── Settings
    ├── Notifications
    └── Account

COMMUNITY SPACE (Collaboration)
├── Mentor Feed (/mentor) [role-gated]
└── Groups (/groups) [feature-gated]
    └── Group Detail (/groups/[id])

ADVANCED (Optional)
└── Offline Mode (/local) [power user feature]
```

---

## Navigation Structure Recommendations

### Unauthenticated State

```
┌──────────────────────────────────────────────────┐
│ 🦬 Buffalo Projects                    [Get Started] [Sign In] │
└──────────────────────────────────────────────────┘
│ Discover     Resources     About                │
```

### Authenticated State

```
┌──────────────────────────────────────────────────┐
│ 🦬 Buffalo Projects          [🔔] [Avatar ▼]     │
└──────────────────────────────────────────────────┘
│ Discover     My Studio     Resources     About  │

Avatar Menu:
├── Profile
├── Mentor Feed [if isMentor]
├── Groups [if enabled]
├── Settings
└── Sign Out
```

---

## URL Structure Cleanup

### Routes to Keep

```
✅ PUBLIC
/ - Homepage
/projects - Public gallery
/p/[slug] - Public project detail
/resources - Resources
/about - About
/support - Help/Support
/coc - Code of Conduct

✅ AUTHENTICATED
/studio - My projects list
/studio/new - Create project
/studio/[id] - Edit project
/studio/[id]/review - Review mode
/profile - User profile
/mentor - Mentor feed
/groups - Groups list
/groups/[id] - Group detail

✅ AUTH
/signin - Sign in
/signup - Sign up

✅ ADVANCED
/local - Offline mode
```

### Routes to Remove/Redirect

```
❌ REMOVE (Demo/Dev)
/openai-demo → Remove (dev only)
/unified-demo → Remove (dev only)
/design-system → Remove (dev only)
/coming-soon → Remove (not needed)

❌ CONSOLIDATE (Duplicates)
/home → Redirect to /
/project/[id] → Redirect to /studio/[id]
/project/[id]/review → Redirect to /studio/[id]/review

⚠️ CLARIFY (Ambiguous)
/search → Integrate into /projects or remove
/collections → Keep if used, otherwise remove
/collections/[slug] → Keep if used
/digest/[id] → Clarify vs /groups/[id]/digest
```

---

## Wayfinding Improvements

### 1. Breadcrumbs for Context

Add breadcrumbs to workspace:

```
My Studio > Project Name > Review Mode
```

### 2. Active State Indicators

Clear visual indication of current location in nav

### 3. Contextual Help

Tooltips explaining:

- "My Studio" = Your private workspace
- "Discover" = Browse public projects
- "Mentor Feed" = Review projects (mentors only)

### 4. Empty States with Direction

When user has no projects:

```
┌────────────────────────────────────┐
│  Your workspace is empty           │
│  Start your first project          │
│  [Create Project] or [Import]      │
└────────────────────────────────────┘
```

---

## Priority Action Items

### Immediate (Critical UX)

1. **Clarify "Start building" CTA**
   - Lead to signup, not offline mode
   - Make offline mode secondary/advanced

2. **Add "My Studio" to authenticated nav**
   - Users need clear path to their workspace
   - Differentiate from public "Discover"

3. **Fix post-auth redirect**
   - Signup → onboarding flow
   - Signin → last workspace or list

4. **Remove demo routes**
   - Move to dev-only or feature flags
   - Clean production IA

### Secondary (Polish)

5. **Consolidate duplicate routes**
   - /home → /
   - Legacy /project routes → /studio

6. **Add breadcrumbs to workspace**
   - Help users understand depth
   - Easy navigation back

7. **Clarify collections vs groups**
   - Are these the same? Different?
   - Should collections exist?

8. **Improve empty states**
   - Guide users when no content
   - Clear next actions

---

## Questions to Answer

1. **What's the relationship between Studio and Local?**
   - Can local projects be synced?
   - Should local be hidden until needed?

2. **What are Collections for?**
   - Curated project groups?
   - User-created lists?
   - Admin feature?

3. **How do Groups work?**
   - Educator cohorts?
   - Company teams?
   - Public communities?

4. **Should /search be standalone?**
   - Or integrated into /projects?
   - What can users search?

5. **Post-auth experience?**
   - Onboarding flow for new users?
   - Direct to workspace for returning?

---

## Next Steps

1. [ ] Test current auth flows (signup/signin redirects)
2. [ ] Map out onboarding experience
3. [ ] Design My Studio navigation structure
4. [ ] Implement breadcrumbs in workspace
5. [ ] Remove demo routes
6. [ ] Consolidate duplicate routes
7. [ ] Test with real users
8. [ ] Iterate based on feedback

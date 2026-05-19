# Build Prompt: AI-Native Discovery for Buffalo Projects

## What We're Building

Buffalo Projects becomes **AI-readable** — orgs (recruiters, accelerators, investors, grant programs) can discover builders by querying real proof, not resume claims. Builders control who can find them and see who searched.

Two sides:
1. **Builders** — consent controls in settings, visibility into who's searching
2. **Searchers** — AI-native discovery UI + MCP access for programmatic queries

---

## Product Goals

- Builders opt into discoverability by org type (recruiter, accelerator, investor, mentor)
- Searchers describe who they want in natural language, get matches ranked by proof density
- Results show WHY each builder matched (evidence, not keywords)
- Power users get MCP access for AI agent integration
- Buffalo becomes the trust layer between builder proof and org AI agents

---

## Technical Architecture

### New Routes

```
/discover                    — search landing (public, signup-gated for results)
/discover/results            — search results page
/discover/b/[handle]         — builder profile (searcher view, condensed)
/discover/signup             — org registration
/discover/dashboard          — saved searches, lists, API keys, usage
/discover/dashboard/settings — org settings, billing
```

### Database Changes (Firestore)

**builders collection — new fields:**
```typescript
{
  // ...existing fields
  discovery: {
    enabled: boolean;                    // master toggle
    allowedOrgTypes: string[];           // ['recruiter', 'accelerator', 'investor', 'mentor']
    searchableFields: {
      skills: boolean;
      school: boolean;
      location: boolean;
      graduationYear: boolean;
      metrics: boolean;                  // revenue, users, etc.
    };
    lastIndexedAt: Timestamp;
  };
}
```

**New collection: orgs**
```typescript
{
  id: string;
  name: string;
  type: 'recruiter' | 'accelerator' | 'investor' | 'grant' | 'mentor' | 'other';
  domain: string;                        // verified email domain
  verified: boolean;
  createdAt: Timestamp;

  // API access
  apiKey: string;                        // hashed
  apiKeyPrefix: string;                  // first 8 chars for display
  mcpEnabled: boolean;

  // Usage
  plan: 'free' | 'pro' | 'enterprise';
  queryCount: number;
  queryLimit: number;

  // Contacts
  primaryContact: {
    email: string;
    name: string;
  };
}
```

**New collection: searchQueries**
```typescript
{
  id: string;
  orgId: string;
  query: string;                         // natural language query
  parsedFilters: {                       // AI-extracted filters
    skills?: string[];
    graduationYear?: number;
    location?: string;
    projectStage?: string[];
    evidenceTypes?: string[];
    minVouches?: number;
    // ...
  };
  resultCount: number;
  createdAt: Timestamp;
  saved: boolean;
  name?: string;                         // if saved
}
```

**New collection: searchImpressions**
```typescript
{
  id: string;
  builderId: string;
  orgId: string;
  queryId: string;
  query: string;                         // denormalized for builder visibility
  createdAt: Timestamp;

  // Actions taken
  profileViewed: boolean;
  profileViewedAt?: Timestamp;
  contactRequested: boolean;
  contactRequestedAt?: Timestamp;
}
```

**New collection: savedBuilders**
```typescript
{
  id: string;
  orgId: string;
  builderId: string;
  notes?: string;
  tags?: string[];
  savedAt: Timestamp;
}
```

**New collection: contactRequests**
```typescript
{
  id: string;
  orgId: string;
  builderId: string;
  message: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: Timestamp;
  respondedAt?: Timestamp;
}
```

### Search Infrastructure

**Option A: Firestore + Cloud Functions**
- Store denormalized search index in `builderSearchIndex` collection
- Cloud Function triggers on builder/project updates to reindex
- Query with composite indexes

**Option B: Algolia/Typesense**
- Better for complex queries, faceting, typo tolerance
- Sync via Cloud Functions on builder/project changes
- Query from API route

**Recommendation:** Start with Firestore for v1, migrate to Algolia if query complexity demands it.

### AI Query Parsing

**API route: `/api/discover/parse-query`**
- Input: natural language query
- Output: structured filters
- Use Claude to extract: skills, graduation year, location, project stages, evidence types, etc.

```typescript
// Example
Input: "CS students graduating 2027 who've shipped a product with real users"
Output: {
  skills: ["computer science"],
  graduationYear: 2027,
  projectStage: ["launched", "scaling"],
  evidenceTypes: ["users"],
  hasLiveDemo: true
}
```

### MCP Server

**Location:** `apps/mcp-server/` (new package) or `apps/web/app/api/mcp/`

**Endpoint:** `https://mcp.buffalobuilds.com` or `https://buffalobuilds.com/api/mcp`

**Auth:** Bearer token (org API key)

**Tools exposed:**

```typescript
// Tool: search_builders
{
  name: "search_builders",
  description: "Search for builders matching criteria. Returns builders who have opted into discovery for your org type.",
  parameters: {
    query?: string;                      // natural language (parsed server-side)
    skills?: string[];
    graduationYear?: number;
    location?: string;
    school?: string;
    projectStage?: string[];             // idea, building, launched, scaling
    evidenceTypes?: string[];            // github, revenue, users, vouches, liveDemo
    minVouches?: number;
    minProjects?: number;
    limit?: number;                       // default 20, max 100
    offset?: number;
  },
  returns: {
    total: number;
    builders: Array<{
      id: string;
      handle: string;
      name: string;
      school?: string;
      graduationYear?: number;
      location?: string;
      skills: string[];
      projectCount: number;
      topProject: {
        title: string;
        stage: string;
        evidenceSummary: string;
      };
      matchReasons: string[];            // why this builder matched
    }>;
  }
}

// Tool: get_builder
{
  name: "get_builder",
  description: "Get full profile and projects for a builder",
  parameters: {
    handle: string;
  },
  returns: {
    id: string;
    handle: string;
    name: string;
    bio?: string;
    school?: string;
    major?: string;
    graduationYear?: number;
    location?: string;
    skills: string[];
    projects: Array<{
      id: string;
      title: string;
      description: string;
      stage: string;
      category: string;
      skills: string[];
      evidence: {
        githubCommits?: number;
        liveUrl?: string;
        users?: number;
        revenue?: boolean;
        vouches: number;
      };
      topMilestones: Array<{
        title: string;
        date: string;
        source: string;
      }>;
    }>;
    vouches: Array<{
      relationship: string;
      contribution: string;
      outcome: string;
    }>;
  }
}

// Tool: get_project
{
  name: "get_project",
  description: "Get full details for a specific project",
  parameters: {
    builderId: string;
    projectId: string;
  },
  returns: {
    // Full project object with all evidence, milestones, vouches
  }
}
```

---

## Builder-Side UI Spec

### Settings > Discovery

**Location:** `/app/settings` — add new "Discovery" section

**Component:** `apps/web/src/components/settings/DiscoverySettings.tsx`

```
┌─────────────────────────────────────────────────────────┐
│ Discovery                                               │
│                                                         │
│ Let the right people find you through your work.       │
│                                                         │
│ ┌─────────────────────────────────────────────────────┐ │
│ │                                                     │ │
│ │ Make me discoverable                    [  toggle ] │ │
│ │                                                     │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                         │
│ When enabled:                                          │ │
│                                                         │
│ Who can find me?                                       │
│ ┌─────────────────────────────────────────────────────┐ │
│ │ ☑ Recruiters & employers                           │ │
│ │ ☑ Accelerators & programs                          │ │
│ │ ☐ Investors                                        │ │
│ │ ☐ Mentors & collaborators                          │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                         │
│ What's searchable?                                     │
│ ┌─────────────────────────────────────────────────────┐ │
│ │ ☑ Skills & project categories                      │ │
│ │ ☑ School & graduation year                         │ │
│ │ ☑ Location                                         │ │
│ │ ☐ Metrics (revenue, users)                         │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                         │
│ ─────────────────────────────────────────────────────── │
│                                                         │
│ Recent searches that found you                         │
│                                                         │
│ ┌─────────────────────────────────────────────────────┐ │
│ │ Acme Corp · Recruiter                    2 days ago│ │
│ │ "python developers with shipped products"          │ │
│ │                                                     │ │
│ │ TechStars · Accelerator                  1 week ago│ │
│ │ "founders with revenue"                            │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                         │
│ Contact requests (2)                       View all → │ │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

**States:**
- Discovery off: show benefits, CTA to enable
- Discovery on: show controls, recent searches, contact requests
- Empty state: "No one has searched for you yet"

### Contact Requests

**Location:** `/app/settings/contacts` or modal from settings

```
┌─────────────────────────────────────────────────────────┐
│ Contact Requests                                        │
│                                                         │
│ ┌─────────────────────────────────────────────────────┐ │
│ │ Sarah Kim · Acme Corp · Recruiter       2 days ago │ │
│ │                                                     │ │
│ │ "Hi Maya, I saw your Transcript Cutter project and │ │
│ │ would love to chat about our summer internship..." │ │
│ │                                                     │ │
│ │                         [Decline]  [Accept & Reply] │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                         │
│ ┌─────────────────────────────────────────────────────┐ │
│ │ James Chen · YC · Investor              1 week ago │ │
│ │                                                     │ │
│ │ "Impressed by your revenue metrics..."             │ │
│ │                                                     │ │
│ │                                          [Declined] │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

## Searcher-Side UI Spec

### Landing: `/discover`

**Access:** Public landing, signup required to see results

```
┌─────────────────────────────────────────────────────────┐
│ Buffalo Discover                       [Sign in]       │
│                                                         │
│                                                         │
│           Find builders by proof,                      │
│           not claims.                                  │
│                                                         │
│  Search students and graduates by what they've         │
│  actually shipped — verified commits, real users,      │
│  revenue, and vouches from people who worked           │
│  with them.                                            │
│                                                         │
│ ┌─────────────────────────────────────────────────────┐ │
│ │                                                     │ │
│ │  Describe who you're looking for...                │ │
│ │                                                     │ │
│ │  ┌───────────────────────────────────────────────┐ │ │
│ │  │ CS students graduating 2027 with a shipped   │ │ │
│ │  │ product and real users                       │ │ │
│ │  └───────────────────────────────────────────────┘ │ │
│ │                                                     │ │
│ │                                     [Search →]     │ │
│ │                                                     │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                         │
│  Or browse by category:                                │
│                                                         │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  │
│  │ Software │ │ Design   │ │ Research │ │ Founders │  │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘  │
│                                                         │
│                                                         │
│  ─────────────────────────────────────────────────────  │
│                                                         │
│  Trusted by                                            │
│  [Logos: YC, TechStars, a]                            │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### Signup: `/discover/signup`

```
┌─────────────────────────────────────────────────────────┐
│ Buffalo Discover                                        │
│                                                         │
│ Create your organization account                       │
│                                                         │
│ ┌─────────────────────────────────────────────────────┐ │
│ │ Organization name                                   │ │
│ │ ┌───────────────────────────────────────────────┐   │ │
│ │ │ Acme Corp                                     │   │ │
│ │ └───────────────────────────────────────────────┘   │ │
│ │                                                     │ │
│ │ Work email                                          │ │
│ │ ┌───────────────────────────────────────────────┐   │ │
│ │ │ sarah@acme.com                                │   │ │
│ │ └───────────────────────────────────────────────┘   │ │
│ │                                                     │ │
│ │ I'm looking for talent as a:                       │ │
│ │ ┌───────────────────────────────────────────────┐   │ │
│ │ │ Recruiter / Employer                      ▼  │   │ │
│ │ └───────────────────────────────────────────────┘   │ │
│ │                                                     │ │
│ │ What are you hiring for? (optional)                │ │
│ │ ┌───────────────────────────────────────────────┐   │ │
│ │ │ Summer 2027 software engineering interns     │   │ │
│ │ └───────────────────────────────────────────────┘   │ │
│ │                                                     │ │
│ │                            [Create account →]      │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                         │
│ Already have an account? Sign in                       │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### Results: `/discover/results`

```
┌─────────────────────────────────────────────────────────┐
│ ← Back                                    Acme Corp ▼  │
│                                                         │
│ ┌─────────────────────────────────────────────────────┐ │
│ │ CS students graduating 2027 with shipped product   │ │
│ │ and real users                              [Edit] │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                         │
│ 47 builders                              [Save search] │
│                                                         │
│ ┌─────────────────────────────────────────────────────┐ │
│ │                                                     │ │
│ │  ┌────┐  Maya Chen                                 │ │
│ │  │    │  Stanford · CS · 2027 · San Francisco     │ │
│ │  └────┘  Python · React · ML                      │ │
│ │                                                     │ │
│ │  Top project                                       │ │
│ │  Transcript Cutter · Launched                     │ │
│ │  Video editing tool that cuts by transcript       │ │
│ │                                                     │ │
│ │  Evidence                                          │ │
│ │  ✓ 89 GitHub commits                              │ │
│ │  ✓ 340 users (vouch-verified)                     │ │
│ │  ✓ Live demo                                      │ │
│ │  ✓ 3 vouches                                      │ │
│ │                                                     │ │
│ │  Match: "shipped product" ✓ "real users" ✓        │ │
│ │                                                     │ │
│ │                    [Save]  [View profile →]       │ │
│ │                                                     │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                         │
│ ┌─────────────────────────────────────────────────────┐ │
│ │                                                     │ │
│ │  ┌────┐  Jordan Williams                           │ │
│ │  │    │  MIT · CS · 2027 · Boston                 │ │
│ │  └────┘  React · TypeScript · Node                │ │
│ │                                                     │ │
│ │  ...                                               │ │
│ │                                                     │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                         │
│                                          Load more ↓   │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### Builder Profile (Searcher View): `/discover/b/[handle]`

```
┌─────────────────────────────────────────────────────────┐
│ ← Results                              [Save] [Contact]│
│                                                         │
│ ┌─────────────────────────────────────────────────────┐ │
│ │                                                     │ │
│ │  ┌────────┐  Maya Chen                             │ │
│ │  │        │  Stanford · Computer Science · 2027   │ │
│ │  │ avatar │  San Francisco, CA                    │ │
│ │  │        │                                        │ │
│ │  └────────┘  Building tools for creators          │ │
│ │                                                     │ │
│ │  Skills: Python · React · ML · Product · FFmpeg   │ │
│ │                                                     │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                         │
│ Projects (3)                                           │
│                                                         │
│ ┌─────────────────────────────────────────────────────┐ │
│ │ Transcript Cutter                        Launched  │ │
│ │ Video editing tool that cuts clips by transcript   │ │
│ │                                                     │ │
│ │ Evidence                                           │ │
│ │ ├─ 89 commits · Python, React          (GitHub ✓) │ │
│ │ ├─ 340 users                    (2 vouches verify) │ │
│ │ ├─ transcriptcutter.com                   (Live ✓) │ │
│ │ └─ 3 vouches                                       │ │
│ │                                                     │ │
│ │ Recent milestones                                  │ │
│ │ · "Shipped v2 with batch processing" — May 2026   │ │
│ │ · "Hit 300 users" — Apr 2026                      │ │
│ │                                                     │ │
│ │ Skills demonstrated                                │ │
│ │ Python · FFmpeg · React · CLI design · Product    │ │
│ │                                                     │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                         │
│ ┌─────────────────────────────────────────────────────┐ │
│ │ StudyQueue                               Building  │ │
│ │ ...                                                │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                         │
│ Vouches (5)                                            │
│                                                         │
│ ┌─────────────────────────────────────────────────────┐ │
│ │ "Maya built the entire backend and API. She       │ │
│ │ shipped faster than any student I've worked with."│ │
│ │                                                     │ │
│ │ — Prof. David Lee, Stanford CS                    │ │
│ │   Research advisor · Worked together 8 months     │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                         │
│ ┌─────────────────────────────────────────────────────┐ │
│ │ "The tool actually works. I use it every week."   │ │
│ │                                                     │ │
│ │ — Alex Torres, YouTuber                           │ │
│ │   User · Using product 3 months                   │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                         │
│                                                         │
│ ┌────────────────────────────────────────────────────┐  │
│ │                  Contact Maya                      │  │
│ └────────────────────────────────────────────────────┘  │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### Contact Modal

```
┌─────────────────────────────────────────────────────────┐
│ Contact Maya Chen                              ✕       │
│                                                         │
│ Maya will see your organization name and message.      │
│ She can choose to accept or decline.                   │
│                                                         │
│ ┌─────────────────────────────────────────────────────┐ │
│ │ Hi Maya,                                           │ │
│ │                                                     │ │
│ │ I saw your Transcript Cutter project and was      │ │
│ │ impressed by the user traction. We're hiring      │ │
│ │ summer interns for our video team and I think     │ │
│ │ you'd be a great fit.                             │ │
│ │                                                     │ │
│ │ Would you be open to a quick chat?                │ │
│ │                                                     │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                         │
│                              [Cancel]  [Send request] │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### Dashboard: `/discover/dashboard`

```
┌─────────────────────────────────────────────────────────┐
│ Acme Corp                              [Settings ⚙]    │
│ Recruiter · Free plan                                  │
│                                                         │
│ ┌─────────────────┐ ┌─────────────────┐                │
│ │ Saved searches  │ │ Saved builders  │                │
│ │       3         │ │      12         │                │
│ └─────────────────┘ └─────────────────┘                │
│                                                         │
│ ─────────────────────────────────────────────────────── │
│                                                         │
│ Saved searches                                         │
│                                                         │
│ ┌─────────────────────────────────────────────────────┐ │
│ │ Python + shipped + 2027                47 matches  │ │
│ │ Last run: 2 hours ago              [Run] [Delete]  │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                         │
│ ┌─────────────────────────────────────────────────────┐ │
│ │ Design + client work                   23 matches  │ │
│ │ Last run: 3 days ago               [Run] [Delete]  │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                         │
│ [+ New search]                                         │
│                                                         │
│ ─────────────────────────────────────────────────────── │
│                                                         │
│ Pending contact requests (2)                           │
│                                                         │
│ ┌─────────────────────────────────────────────────────┐ │
│ │ Maya Chen · Sent 2 days ago              Pending   │ │
│ │ Jordan Williams · Sent 1 week ago        Pending   │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                         │
│ ─────────────────────────────────────────────────────── │
│                                                         │
│ API Access                                [Upgrade →]  │
│                                                         │
│ ┌─────────────────────────────────────────────────────┐ │
│ │ MCP Endpoint                                       │ │
│ │ https://buffalobuilds.com/api/mcp                 │ │
│ │                                                     │ │
│ │ API Key                                            │ │
│ │ bf_live_••••••••••••                 [Regenerate] │ │
│ │                                                     │ │
│ │ This month: 47 / 100 queries                      │ │
│ │ ████████░░░░░░░░░░░░                              │ │
│ │                                                     │ │
│ │ [View documentation]                               │ │
│ └─────────────────────────────────────────────────────┘ │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

## Design System Alignment

Use existing Buffalo design tokens. Key specs:

- **Background:** `#0A0D14`
- **Glass cards:** `rgba(255,255,255,0.024)` fill, `rgba(255,255,255,0.063)` border, `backdrop-blur: 56px`
- **Card radius:** `20px`
- **Button radius:** `12px`
- **Primary text:** `#EAEDF3`
- **Secondary text:** `#8B8FA5`
- **Blue accent:** `#3B82F6` — for CTAs, active states, evidence checkmarks
- **Icons:** Lucide, 1.5px stroke

**New components needed:**
- `BuilderCard` — search result card with evidence summary
- `EvidenceBadge` — verified evidence indicator (✓ GitHub, ✓ Vouch-verified)
- `MatchReason` — pill showing why builder matched query
- `SearchInput` — large natural language input with search button
- `OrgTypeSelector` — checkbox group for org types
- `ContactRequestCard` — for builder's settings view
- `UsageBar` — API usage progress indicator

---

## API Routes

```
POST /api/discover/parse-query       — AI parses natural language to filters
POST /api/discover/search            — Execute search, return builders
GET  /api/discover/builder/[handle]  — Get builder profile (searcher view)
POST /api/discover/contact           — Send contact request
GET  /api/discover/contacts          — List contact requests (builder)
POST /api/discover/contacts/[id]     — Accept/decline contact request

POST /api/discover/org/signup        — Create org account
GET  /api/discover/org/me            — Get current org
POST /api/discover/org/api-key       — Regenerate API key
GET  /api/discover/org/searches      — List saved searches
POST /api/discover/org/searches      — Save a search
GET  /api/discover/org/builders      — List saved builders
POST /api/discover/org/builders      — Save a builder

POST /api/mcp                        — MCP endpoint (tool dispatch)
```

---

## Implementation Sequence

### Phase 1: Builder Consent (1-2 days)
1. Add `discovery` fields to builder schema
2. Build `DiscoverySettings` component
3. Add to `/app/settings` page
4. Test: builder can toggle discovery, set preferences

### Phase 2: Search Infrastructure (2-3 days)
1. Create `builderSearchIndex` collection
2. Build indexing Cloud Function (triggers on builder/project update)
3. Build `/api/discover/parse-query` — Claude extracts filters
4. Build `/api/discover/search` — query index, rank by proof density
5. Test: can search builders programmatically

### Phase 3: Searcher UI (3-4 days)
1. Build `/discover` landing page
2. Build `/discover/signup` — org registration
3. Build `/discover/results` — search results
4. Build `/discover/b/[handle]` — builder profile (searcher view)
5. Build `BuilderCard`, `EvidenceBadge`, `MatchReason` components
6. Test: full searcher flow from landing to profile

### Phase 4: Contact & Saved (1-2 days)
1. Build contact request flow (send, accept, decline)
2. Build saved searches and saved builders
3. Add contact requests to builder settings
4. Test: end-to-end contact flow

### Phase 5: Dashboard & API Access (1-2 days)
1. Build `/discover/dashboard`
2. Build API key generation
3. Build usage tracking
4. Test: org can manage searches, see usage

### Phase 6: MCP Server (2-3 days)
1. Build MCP endpoint with auth
2. Implement `search_builders` tool
3. Implement `get_builder` tool
4. Implement `get_project` tool
5. Write MCP documentation
6. Test: external AI agent can query Buffalo

### Phase 7: Polish & Launch (1-2 days)
1. Empty states, loading states, error states
2. Email notifications (contact requests, search impressions)
3. Rate limiting
4. Analytics events
5. Landing page copy polish

---

## Success Metrics

- Builders: % with discovery enabled
- Searchers: searches per org, contact request rate
- Conversion: contact request → accepted rate
- API: MCP queries per org, unique tools used

---

## Open Questions

1. **Pricing:** Free tier limits? Pro tier pricing?
2. **Verification:** How do we verify org legitimacy? Domain check? Manual review?
3. **Privacy:** Should builders see the actual query text, or just "matched on skills, location"?
4. **Ranking:** How do we rank search results? Proof density score? Recency? Manual boost?
5. **Cohort access:** Do cohort managers get automatic search access to their cohort?

---

## Out of Scope (v1)

- Write tools in MCP (add milestones, etc.)
- Bulk export / ATS integration
- Org teams (multiple users per org)
- Builder-initiated outreach to orgs
- Paid placement / boosted profiles

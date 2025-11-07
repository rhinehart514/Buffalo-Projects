# BuffaloProjects.com - Platform Documentation

**Last Updated**: November 3, 2025
**Status**: MVP Complete, Pre-Launch Hardening Phase
**Version**: 1.0.0-beta

---

## Vision

BuffaloProjects.com is Buffalo's complete entrepreneurial resource hub, combining curated local resources with persistent workspace tools for developing business ideas over time. It serves as the central directory for Buffalo's startup ecosystem while providing practical tools for entrepreneurs to develop and track their ventures.

## Core Value Proposition

- **For Buffalo Entrepreneurs**: One-stop hub for all local resources, funding, networking, and workspace options with persistent project development tools
- **For Students**: Free workspace tools to develop business ideas with academic integration and mentor feedback
- **For the Community**: Showcase of Buffalo's entrepreneurial activity and innovation through public project profiles
- **For Educators**: Class management tools to track student progress and provide structured feedback
- **For Mentors**: Curated feed of local projects seeking guidance, with structured feedback capabilities

---

## Current Platform Features

### ✅ Core Workspace (Implemented)

**Project Management**
- Firebase Authentication for cross-device sync and collaboration
- Unique workspace codes (BUF-XXXX format) for project identification
- Auto-save functionality (10-second debounce)
- Offline support with localStorage fallback
- Version history with restore capability
- Automatic pivot detection using change magnitude analysis

**Business Model Canvas**
- Full 9-field interactive canvas:
  - Customer Segments
  - Value Propositions
  - Channels
  - Customer Relationships
  - Revenue Streams
  - Key Resources
  - Key Activities
  - Key Partners
  - Cost Structure
- Rich text editing with AI assistance (Google Gemini integration)
- Evidence attachment per field (images, videos, PDFs)
- Field-level version tracking

**Additional Workspace Tools**
- Project journal with timestamped entries
- Document manager with Firebase Storage integration
- Pivot timeline with visual magnitude indicators
- Context notes and iframe embeds
- Real-time chat (planned for collaboration)

### ✅ Public Discovery (Implemented)

**Public Projects Gallery** (`/projects`)
- Server-side rendered project cards
- Search by name, description, tags
- Filter by stage: Idea, Building, Testing, Launched
- Sort by: Recently Published, Recently Updated, Alphabetical
- Tag-based filtering with multi-select
- Pagination/infinite scroll

**Public Project Pages** (`/p/[slug]`)
- SEO-optimized with dynamic Open Graph metadata
- Server-side rendering for performance
- Displays sanitized project data (no private fields)
- Comment system for community feedback
- Shareable URLs with custom slugs

**Publishing Flow**
- Publish gate checklist (title, problem, solution, audience)
- Automatic slug generation from project name
- Public/private toggle with instant updates
- External link support for live projects
- Buffalo affiliation badge system

### ✅ Mentor Platform (Implemented)

**Mentor Mode** (`/mentor`)
- Role-based access with `isMentor` flag
- Curated feed of all public projects
- Advanced filtering:
  - Stage filter
  - Tag filter
  - Buffalo-affiliated projects only
  - Recently updated (last 7 days)
  - Projects with specific asks
- Shortlist feature for tracking interesting projects
- Quick feedback actions

**Comments & Feedback**
- Markdown-supported comments on public projects
- Mention support (@username) with autocomplete
- Edit/delete for comment owners
- Email notifications for new feedback
- In-app notification system with unread badges

**Notifications**
- Real-time notification badge in navigation
- Dropdown with recent notifications (last 10)
- Types: New comment, Mention, Intro (planned)
- Email notifications with opt-out preference
- Mark as read/Mark all as read functionality

### ✅ Resources & Community (Implemented)

**Resources Directory** (`/resources`)
- Curated list of Buffalo entrepreneurship resources
- Categories: Funding, Networking, Education, Workspace
- External links to local organizations
- Search and filter capabilities

**About & Support** (`/about`, `/support`)
- Platform mission and story
- Contact information
- FAQ and support resources

---

## Tech Stack

### Frontend
- **Framework**: Next.js 15.1.3 (App Router)
- **React**: 18.3.1 with TypeScript 5.8.3
- **Styling**: Tailwind CSS 4.0.0-alpha.37
- **UI Components**: Radix UI primitives
- **State Management**: Zustand 5.0.3
- **Forms**: React Hook Form with Zod validation
- **Markdown**: Remark + Rehype ecosystem
- **Icons**: Custom icon system
- **Animations**: Framer Motion with reduced-motion support

### Backend & Services
- **Database**: Firebase Firestore
- **Authentication**: Firebase Auth
- **Storage**: Firebase Storage (for documents/evidence)
- **AI Integration**: Google Gemini API 0.21.0
- **Rate Limiting**: Upstash Redis + @upstash/ratelimit
- **Email**: SendGrid (configured for notifications)
- **Analytics**: PostHog + Vercel Analytics
- **Error Tracking**: Sentry (configured)

### Developer Tools
- **Testing**: Playwright (E2E) + Vitest (unit tests)
- **Code Quality**: ESLint + Prettier
- **Type Checking**: TypeScript strict mode
- **Build**: Next.js standalone output
- **Deployment**: Vercel with CI/CD
- **Security**: DOMPurify for sanitization, CSRF protection

### Utilities
- **Code Generation**: nanoid for workspace codes
- **Date Handling**: date-fns
- **Slug Generation**: Custom slug generator with conflict resolution
- **Environment Validation**: Custom env verification script

---

## Project Structure

```
buffalo-projects/
├── app/                          # Next.js App Router
│   ├── (studio)/                 # Authenticated routes
│   │   ├── studio/               # Workspace editor
│   │   ├── studio/new/           # Project creation
│   │   ├── groups/               # Group management (in progress)
│   │   ├── mentor/               # Mentor feed
│   │   ├── profile/              # User profile settings
│   │   └── local/                # Local/offline workspaces
│   ├── (public)/                 # Public routes
│   │   ├── projects/             # Public projects gallery
│   │   ├── resources/            # Resources directory
│   │   ├── about/                # About page
│   │   ├── support/              # Support page
│   │   └── p/[slug]/             # Public project detail
│   ├── (auth)/                   # Auth routes
│   │   ├── signup/
│   │   └── signin/
│   ├── api/                      # API routes
│   │   └── og/[slug]/            # Open Graph image generation
│   ├── layout.tsx                # Root layout
│   ├── page.tsx                  # Homepage
│   ├── error.tsx                 # Error boundary
│   └── not-found.tsx             # 404 page
├── src/
│   ├── components/               # React components
│   │   ├── workspace/            # Workspace-specific
│   │   ├── navigation/           # Navigation components
│   │   ├── ui/                   # Radix-based UI system
│   │   ├── motion/               # Animation components
│   │   ├── comments/             # Comment system
│   │   ├── notifications/        # Notification components
│   │   ├── mentor/               # Mentor-specific components
│   │   └── common/               # Shared components
│   ├── services/                 # Business logic
│   │   ├── firebaseDatabase.ts   # Firestore operations
│   │   ├── firebaseAuth.ts       # Auth operations
│   │   ├── firebaseStorage.ts    # Storage operations
│   │   ├── localWorkspaceService.ts # LocalStorage fallback
│   │   ├── geminiService.ts      # AI integration
│   │   ├── commentService.ts     # Comment CRUD
│   │   ├── notificationService.ts # Notification system
│   │   └── emailService.ts       # Email notifications
│   ├── stores/                   # Zustand state management
│   │   ├── workspaceStore.ts     # Workspace state
│   │   ├── authStore.ts          # Auth state
│   │   └── groupStore.ts         # Group state
│   ├── domain/                   # Domain-driven design layer
│   │   ├── services/             # Domain services
│   │   │   ├── VersionService.ts # Version management
│   │   │   └── PivotDetectionService.ts # Pivot detection
│   │   ├── workspace/            # Workspace entities
│   │   └── shared/               # Value objects (ProjectCode)
│   ├── types/                    # TypeScript interfaces
│   │   └── index.ts              # Main type definitions
│   ├── utils/                    # Utility functions
│   │   ├── codeGenerator.ts      # BUF-XXXX code generation
│   │   ├── slugGenerator.ts      # URL slug generation
│   │   ├── sanitize.ts           # XSS protection
│   │   ├── env.ts                # Environment validation
│   │   └── mentionParser.ts      # @mention parsing
│   ├── hooks/                    # Custom React hooks
│   │   ├── useAutosave.ts        # Autosave logic
│   │   └── usePublicProjects.ts  # Public projects fetching
│   ├── config/                   # Configuration
│   │   └── firebase.ts           # Firebase config
│   └── styles/                   # Global styles
├── tests/                        # E2E and integration tests
│   ├── smoke.spec.ts             # Basic smoke tests
│   └── integration/              # Integration tests (planned)
├── docs/                         # Documentation
│   ├── DEPLOYMENT.md             # Deployment guide
│   ├── PRODUCTION_CHECKLIST.md   # Launch checklist
│   ├── SECURITY_VERIFICATION.md  # Security testing guide
│   ├── DNS_SETUP_GUIDE.md        # DNS configuration
│   └── MONITORING_SETUP_GUIDE.md # Observability setup
├── scripts/                      # Build and utility scripts
│   └── verify-env.mjs            # Environment validation
├── public/                       # Static assets
├── firestore.rules               # Firestore security rules
├── storage.rules                 # Storage security rules
├── middleware.ts                 # Next.js middleware (auth, CSRF)
├── next.config.mjs               # Next.js configuration
├── tailwind.config.ts            # Tailwind configuration
├── playwright.config.ts          # E2E test configuration
├── vitest.config.ts              # Unit test configuration
└── vercel.json                   # Vercel deployment config
```

---

## Data Models

### Core Workspace

```typescript
interface Workspace {
  // Identity
  id: string;                     // Firestore document ID
  code: string;                   // BUF-XXXX unique code
  ownerId: string;                // Firebase Auth UID

  // Basic Info
  projectName: string;
  description: string;
  oneLiner?: string;              // Short pitch
  stage?: 'idea' | 'building' | 'testing' | 'launched';
  tags: string[];
  buffaloAffiliated?: boolean;

  // Timestamps
  createdAt: Timestamp;
  lastModified: Timestamp;
  publishedAt?: Timestamp;

  // Privacy
  isPublic: boolean;
  slug?: string;                  // URL-friendly slug
  publicLink?: string;            // External project URL

  // Tool States
  bmcData: CanvasState;           // Business Model Canvas
  leanCanvasData?: LeanCanvasData; // Lean Canvas (schema exists)
  mvpPlan?: MVPPlan;              // MVP Planner (schema exists)
  interviews?: InterviewSession[]; // Customer interviews (schema exists)
  journal: JournalEntry[];
  documents: ProjectDocument[];
  iframeEmbeds?: IframeEmbed[];
  contextNotes: ContextNote[];

  // Versioning & Pivots
  versions: Version[];
  pivots: Pivot[];

  // Collaboration (future)
  chatMessages: ChatMessage[];
  collaborators?: string[];       // User IDs

  // Asks (for mentor feed)
  asks?: string[];                // What builder needs help with
}
```

### Business Model Canvas

```typescript
interface CanvasState {
  customerSegments: string;
  valuePropositions: string;
  channels: string;
  customerRelationships: string;
  revenueStreams: string;
  keyResources: string;
  keyActivities: string;
  keyPartners: string;
  costStructure: string;

  // Evidence attachments per field
  evidence?: {
    [fieldName: string]: string[]; // Document IDs
  };
}
```

### Version & Pivot Tracking

```typescript
interface Version {
  id: string;
  timestamp: Timestamp;
  bmcData: CanvasState;
  snapshot: string;               // User-provided note
  isAutoSave: boolean;
  userId: string;                 // Who created this version
}

interface Pivot {
  id: string;
  date: Timestamp;
  fromVersion: string;
  toVersion: string;
  fields: string[];               // Which BMC fields changed
  magnitude: 'minor' | 'major' | 'complete';
  score: number;                  // 0-100 calculated score
  userNotes?: string;
  aiAnalysis?: string;            // Gemini-generated insights
}
```

### Comments & Notifications

```typescript
interface Comment {
  id: string;
  projectId: string;
  userId: string;
  userDisplayName: string;
  userPhotoURL?: string;
  content: string;                // Markdown supported
  mentions: string[];             // Mentioned user IDs
  createdAt: Timestamp;
  updatedAt: Timestamp;
  isEdited: boolean;
}

interface Notification {
  id: string;
  userId: string;                 // Recipient
  type: 'comment' | 'mention' | 'intro';
  projectId: string;
  actorId: string;                // Who triggered it
  actorName: string;
  message: string;
  read: boolean;
  createdAt: Timestamp;
  actionUrl: string;              // Where to navigate on click
}
```

### Public Projects (Safe Subset)

```typescript
interface PublicProject {
  id: string;                     // Same as workspace ID
  slug: string;
  projectName: string;
  oneLiner: string;
  description: string;
  stage: string;
  tags: string[];
  buffaloAffiliated: boolean;

  // Canvas data (sanitized)
  problem: string;                // From BMC value propositions
  solution: string;               // From BMC value propositions
  targetAudience: string;         // From BMC customer segments

  // Metadata
  ownerId: string;
  ownerDisplayName: string;
  ownerPhotoURL?: string;
  publishedAt: Timestamp;
  lastModified: Timestamp;

  // Stats
  viewCount?: number;
  commentCount?: number;
  pivotCount?: number;

  // Asks
  asks?: string[];

  // External
  publicLink?: string;            // Live project URL
}
```

---

## Firestore Structure

```
/workspaces/{workspaceId}         # Private workspace data
/public_projects/{workspaceId}    # Public project subset
/users/{userId}                   # User profiles
/comments/{commentId}             # Top-level comments collection
/notifications/{notificationId}   # User notifications
/groups/{groupId}                 # Group/cohort data (in progress)
```

**Security Rules**: See `firestore.rules` for detailed access control

---

## Development Commands

```bash
# Install dependencies
npm install

# Start development server
npm run dev                       # http://localhost:3000

# Type checking
npm run typecheck

# Linting
npm run lint
npm run lint:fix

# Testing
npm test                          # Run all tests
npm run test:e2e                  # E2E tests with Playwright
npm run test:unit                 # Unit tests with Vitest

# Build
npm run build                     # Production build
npm run build:skip-verify         # Skip env verification
TURBOPACK=0 npm run build         # Build without Turbopack (debugging)

# Preview production build
npm run preview

# Security
npm audit                         # Check for vulnerabilities
npm run secret:scan               # Scan for exposed secrets

# Deployment
npx vercel                        # Deploy to Vercel preview
npx vercel --prod                 # Deploy to production
```

---

## Environment Variables

### Required for Development

```bash
# Firebase Configuration (client-safe)
NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789
NEXT_PUBLIC_FIREBASE_APP_ID=1:123456789:web:abcdef

# Google Gemini AI (client-safe for limited use)
NEXT_PUBLIC_GEMINI_API_KEY=your_gemini_key

# Upstash Redis (server-only for rate limiting)
UPSTASH_REDIS_REST_URL=https://your-redis.upstash.io
UPSTASH_REDIS_REST_TOKEN=your_token

# PostHog Analytics (client-safe)
NEXT_PUBLIC_POSTHOG_KEY=your_posthog_key
NEXT_PUBLIC_POSTHOG_HOST=https://app.posthog.com

# Sentry Error Tracking (client-safe)
NEXT_PUBLIC_SENTRY_DSN=your_sentry_dsn

# SendGrid (server-only)
SENDGRID_API_KEY=your_sendgrid_key
SENDGRID_FROM_EMAIL=noreply@buffaloprojects.com
```

### Optional Configuration

```bash
# Feature flags
NEXT_PUBLIC_ENABLE_COMMENTS=true
NEXT_PUBLIC_ENABLE_MENTOR_MODE=true
NEXT_PUBLIC_ENABLE_GROUPS=false  # Not yet ready

# Rate limiting
RATE_LIMIT_MAX_REQUESTS=10
RATE_LIMIT_WINDOW=60000          # 1 minute in ms

# Environment
NODE_ENV=development|production
```

See `.env.example` for complete reference.

---

## Key Architectural Decisions

### 1. Authentication: Firebase Auth (vs. Code-Only Access)
**Decision**: Require Firebase Authentication for workspace access
**Rationale**:
- Cross-device synchronization
- Better security for user data
- Enables collaboration features
- Professional user management

**Trade-off**: Higher friction for first-time users vs. original "code-only" vision
**Future**: Consider hybrid mode (anonymous + optional auth upgrade)

### 2. Build Tool: Next.js (vs. Vite)
**Decision**: Use Next.js App Router instead of Vite + React Router
**Rationale**:
- Server-side rendering for SEO (critical for public projects)
- API routes for serverless functions
- Built-in optimization (images, fonts, code splitting)
- Better production deployment story

**Trade-off**: More opinionated framework, larger learning curve

### 3. Database: Firebase (vs. LocalStorage-First)
**Decision**: Firebase Firestore as primary database with localStorage fallback
**Rationale**:
- Real-time sync capabilities
- Scalable from day one
- Offline support built-in
- Enables multi-device access

**Trade-off**: External dependency, potential cost at scale

### 4. State Management: Zustand (vs. Redux/Context)
**Decision**: Zustand for client-side state management
**Rationale**:
- Lightweight and performant
- Simple API, minimal boilerplate
- Good TypeScript support
- Sufficient for current needs

**Trade-off**: None significant for this use case

### 5. Security-First Approach
**Decision**: Implement rate limiting, CSRF protection, input sanitization from the start
**Rationale**:
- Protecting user data is paramount
- Easier to build in than bolt on later
- Buffalo community trust is critical

**Trade-off**: Additional complexity in middleware and API routes

### 6. Accessibility as Core Feature
**Decision**: WCAG 2.1 AA compliance as launch requirement
**Rationale**:
- Inclusive design benefits everyone
- Legal compliance (especially for educational use)
- Better UX overall (keyboard nav, focus management)

**Trade-off**: Additional development time, ongoing maintenance

---

## Current Status & Roadmap

### ✅ Completed (v1.0 MVP)
- [x] Full workspace editor with BMC
- [x] Auto-save and version management
- [x] Pivot detection and tracking
- [x] Project journal and document management
- [x] Public projects gallery with search/filter
- [x] Public project pages with SEO
- [x] Comment system with mentions
- [x] Notification system (in-app + email)
- [x] Mentor mode with curated feed
- [x] Resources directory
- [x] Firebase authentication and database
- [x] Security hardening (rate limiting, CSRF, sanitization)
- [x] Performance optimization (SSR, image optimization)
- [x] Deployment infrastructure (Vercel)

### 🚧 In Progress (Pre-Launch)
- [ ] Comprehensive test suite (unit + E2E)
- [ ] Accessibility compliance (WCAG 2.1 AA)
- [ ] Environment configuration cleanup
- [ ] Performance baseline (Lighthouse audits)
- [ ] Mobile experience polish
- [ ] API documentation

### 📋 Planned (v1.1 - Post-Launch)
- [ ] Code-based access option (anonymous mode)
- [ ] Additional tools (Lean Canvas, MVP Planner, Interview Guide)
- [ ] Group/cohort management for educators
- [ ] Enhanced analytics dashboard
- [ ] Team collaboration features
- [ ] Advanced mentor features (intro automation, structured feedback)

### 🔮 Future (v2.0+)
- [ ] Custom backend migration (Firebase → self-hosted or Supabase)
- [ ] Real-time collaborative editing
- [ ] API for third-party integrations
- [ ] Mobile native apps (iOS, Android)
- [ ] Advanced discovery (trending, collections, curated lists)
- [ ] Investor/funding features
- [ ] Event calendar integration
- [ ] Buffalo ecosystem map

---

## Success Metrics

### Launch Goals (First 30 Days)
- **Projects Created**: 50+
- **Projects Published**: 20+
- **Active Mentors**: 10+
- **Comments Left**: 100+
- **Weekly Active Users**: 100+
- **Lighthouse Performance**: >= 90
- **Lighthouse Accessibility**: >= 95
- **Test Coverage**: >= 80%

### Long-Term KPIs
- **User Retention**: 40% weekly active users return
- **Engagement**: Average 5+ versions per project
- **Community**: 1+ comment per published project
- **Impact**: 5+ documented pivots leading to successful launches
- **Network Effect**: 20% of users connect with mentors/collaborators

---

## Contributing

### Code Quality Standards
- **TypeScript Strict Mode**: All code must type-check
- **ESLint**: No warnings on production builds
- **Testing**: All new features require tests
- **Accessibility**: All UI must be keyboard navigable
- **Documentation**: Public APIs must be documented

### Development Workflow
1. Read existing code patterns before implementing
2. Ask questions if requirements are unclear
3. Fix root causes, not symptoms
4. No hardcoding - use constants and configuration
5. Write tests for your code
6. Run full test suite before committing
7. Use conventional commits for changelog generation

### Pull Request Checklist
- [ ] Code follows existing patterns
- [ ] Tests pass (`npm test`)
- [ ] Types check (`npm run typecheck`)
- [ ] Linter passes (`npm run lint`)
- [ ] Accessibility tested (keyboard nav, screen reader)
- [ ] Mobile tested (responsive design)
- [ ] Documentation updated (if API changed)

---

## Support & Contact

**Documentation**: See `/docs` directory for guides
**Issues**: GitHub Issues for bug reports and feature requests
**Security**: Report security issues privately to [security contact]
**Community**: [Discord/Slack link for Buffalo entrepreneurs]

---

**Created for Buffalo entrepreneurs, by Buffalo entrepreneurs.**
Building the future of Buffalo's startup ecosystem, one project at a time. 🦬🚀

---

## License

[License information - MIT, Apache 2.0, or proprietary]

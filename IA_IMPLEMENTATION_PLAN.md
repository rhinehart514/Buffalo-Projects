# Information Architecture - Implementation Plan

**Date**: November 6, 2025
**Estimated Time**: 4-6 hours total
**Priority**: 🔴 Critical (Pre-Launch)

---

## Overview

This document provides specific, actionable steps to fix the 5 validated IA issues. Each fix includes exact file locations, code changes, and testing criteria.

---

## Phase 1: Critical Fixes (1-2 hours)

### Fix #1: Update Homepage CTAs

**Problem**: Both "Start building" and "Create your project" go to `/local` instead of authenticated flow

**File**: `app/page.tsx`

**Current Code**:

```tsx
<Link href="/local">
  <Button variant="primary" size="lg">
    Start building
  </Button>
</Link>

// ... later in file ...

<Link href="/local">
  <Button variant="primary" size="xl">
    Create your project
  </Button>
</Link>
```

**New Code**:

```tsx
// Add auth check at top of component
"use client";
import { useAuthStore } from "@/stores/authStore";

export default function HomePage() {
  const { user, loading } = useAuthStore();

  // Determine CTA destination based on auth
  const primaryCtaHref = user ? "/studio/new" : "/signup";

  return (
    <>
      {/* Hero CTA */}
      <Link href={primaryCtaHref}>
        <Button variant="primary" size="lg">
          {user ? "Create project" : "Get started"}
        </Button>
      </Link>

      {/* Secondary CTA - make offline mode less prominent */}
      <Link href="/projects">
        <Button variant="secondary" size="lg">
          Browse projects
        </Button>
      </Link>

      {/* Add tertiary link for offline mode */}
      {!user && (
        <Link
          href="/local"
          className="text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          Or try offline mode (no account needed)
        </Link>
      )}

      {/* Bottom CTA */}
      <Link href={primaryCtaHref}>
        <Button variant="primary" size="xl">
          {user ? "Create your project" : "Get started free"}
        </Button>
      </Link>
    </>
  );
}
```

**Alternative (simpler, no auth check)**:

```tsx
// If you don't want client-side auth check, just redirect to signup
<Link href="/signup">
  <Button variant="primary" size="lg">
    Get started
  </Button>
</Link>

<Link href="/projects">
  <Button variant="secondary" size="lg">
    Browse projects
  </Button>
</Link>

// Add link to offline mode in fine print
<p className="text-sm text-muted-foreground">
  No account needed? <Link href="/local" className="underline">Try offline mode</Link>
</p>
```

**Testing**:

- [ ] Unauthenticated: "Get started" goes to `/signup`
- [ ] Authenticated: "Create project" goes to `/studio/new`
- [ ] Offline mode link is visible but secondary
- [ ] Mobile: CTAs render correctly

---

### Fix #2: Add "My Studio" to Authenticated Navigation

**Problem**: Authenticated users don't see link to their workspace

**File**: `src/components/navigation/PlatformNavNext.tsx`

**Current Code** (approximately line 80-120):

```tsx
<nav>
  <ul>
    <li>
      <Link href="/projects">Projects</Link>
    </li>
    <li>
      <Link href="/resources">Resources</Link>
    </li>
    <li>
      <Link href="/about">About</Link>
    </li>
  </ul>
</nav>
```

**New Code**:

```tsx
"use client";
import { useAuthStore } from "@/stores/authStore";
import { usePathname } from "next/navigation";

export function PlatformNavNext() {
  const { user } = useAuthStore();
  const pathname = usePathname();

  // Helper to check if link is active
  const isActive = (path: string) => pathname.startsWith(path);

  return (
    <nav>
      <ul className="flex items-center gap-6">
        {/* Public Projects - rename to "Discover" for authenticated users */}
        <li>
          <Link
            href="/projects"
            className={cn(
              "text-foreground/80 hover:text-foreground transition-colors",
              isActive("/projects") && "text-foreground font-medium",
            )}
          >
            {user ? "Discover" : "Projects"}
          </Link>
        </li>

        {/* My Studio - only show when authenticated */}
        {user && (
          <li>
            <Link
              href="/studio"
              className={cn(
                "text-foreground/80 hover:text-foreground transition-colors",
                isActive("/studio") && "text-foreground font-medium",
              )}
            >
              My Studio
            </Link>
          </li>
        )}

        {/* Resources */}
        <li>
          <Link
            href="/resources"
            className={cn(
              "text-foreground/80 hover:text-foreground transition-colors",
              isActive("/resources") && "text-foreground font-medium",
            )}
          >
            Resources
          </Link>
        </li>

        {/* About */}
        <li>
          <Link
            href="/about"
            className={cn(
              "text-foreground/80 hover:text-foreground transition-colors",
              isActive("/about") && "text-foreground font-medium",
            )}
          >
            About
          </Link>
        </li>
      </ul>
    </nav>
  );
}
```

**Mobile Menu Update** (same file, mobile variant):

```tsx
{
  /* Mobile menu items */
}
<div className="space-y-2">
  <Link href="/projects">
    <Button variant="ghost" className="w-full justify-start">
      {user ? "Discover" : "Projects"}
    </Button>
  </Link>

  {user && (
    <Link href="/studio">
      <Button
        variant="ghost"
        className={cn(
          "w-full justify-start",
          isActive("/studio") && "bg-white/5",
        )}
      >
        My Studio
      </Button>
    </Link>
  )}

  <Link href="/resources">
    <Button variant="ghost" className="w-full justify-start">
      Resources
    </Button>
  </Link>

  <Link href="/about">
    <Button variant="ghost" className="w-full justify-start">
      About
    </Button>
  </Link>
</div>;
```

**Testing**:

- [ ] Unauthenticated: See "Projects, Resources, About"
- [ ] Authenticated: See "Discover, My Studio, Resources, About"
- [ ] Active state highlights current page
- [ ] Mobile menu shows same structure
- [ ] Clicking "My Studio" goes to `/studio`

---

### Fix #3: Hide Demo Routes in Production

**Problem**: `/openai-demo`, `/design-system`, `/unified-demo` are publicly accessible

**Option A: Environment-Based (Recommended)**

**File 1**: `app/openai-demo/page.tsx`

```tsx
import { notFound } from 'next/navigation';

export default function OpenAIDemoPage() {
  // Only show in development
  if (process.env.NODE_ENV !== 'development') {
    notFound();
  }

  return (
    // ... existing demo page code
  );
}
```

**File 2**: `app/design-system/page.tsx`

```tsx
import { notFound } from 'next/navigation';

export default function DesignSystemPage() {
  // Only show in development
  if (process.env.NODE_ENV !== 'development') {
    notFound();
  }

  return (
    // ... existing design system code
  );
}
```

**File 3**: `app/unified-demo/page.tsx`

```tsx
import { notFound } from 'next/navigation';

export default function UnifiedDemoPage() {
  // Only show in development
  if (process.env.NODE_ENV !== 'development') {
    notFound();
  }

  return (
    // ... existing unified demo code
  );
}
```

**Option B: Feature Flag (More Flexible)**

**Add to `.env.local`**:

```bash
NEXT_PUBLIC_ENABLE_DEMO_PAGES=true
```

**Add to `.env.production`** (or Vercel env vars):

```bash
NEXT_PUBLIC_ENABLE_DEMO_PAGES=false
```

**Then in each demo page**:

```tsx
import { notFound } from 'next/navigation';

export default function DemoPage() {
  if (process.env.NEXT_PUBLIC_ENABLE_DEMO_PAGES !== 'true') {
    notFound();
  }

  return (
    // ... demo page code
  );
}
```

**Option C: Move to Separate Subdomain**

```bash
# Create separate Next.js app for design system
design-system/
├── app/
│   ├── openai/page.tsx
│   ├── unified/page.tsx
│   └── components/page.tsx
└── package.json

# Deploy to: https://design.buffaloprojects.com
```

**Testing**:

- [ ] Development: Demo pages load normally
- [ ] Production: Demo pages return 404
- [ ] SEO: Demo pages not indexed by search engines
- [ ] Navigation: No links to demo pages in production

---

## Phase 2: Post-Auth Experience (2-3 hours)

### Fix #4: Clarify Post-Auth Redirects

**Problem**: Users don't know where they land after signin/signup

#### Part A: Signup Redirect

**File**: `app/(auth)/signup/screen.tsx`

**Find the signup success handler** (approximately line 100-150):

```tsx
async function handleSignup(data: SignupFormData) {
  try {
    const userCredential = await createUserWithEmailAndPassword(
      auth,
      data.email,
      data.password,
    );

    // Update user profile
    await updateProfile(userCredential.user, {
      displayName: `${data.firstName} ${data.lastName}`,
    });

    // TODO: Where does user go next?
    router.push("/studio"); // Current behavior
  } catch (error) {
    // ... error handling
  }
}
```

**Updated Code**:

```tsx
async function handleSignup(data: SignupFormData) {
  try {
    const userCredential = await createUserWithEmailAndPassword(
      auth,
      data.email,
      data.password,
    );

    // Update user profile
    await updateProfile(userCredential.user, {
      displayName: `${data.firstName} ${data.lastName}`,
    });

    // Create user document in Firestore
    await setDoc(doc(db, "users", userCredential.user.uid), {
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      buffaloConnection: data.buffaloConnection,
      builderExperience: data.builderExperience,
      createdAt: serverTimestamp(),
      isNew: true, // Flag for first-time users
    });

    // Redirect to onboarding flow
    router.push("/studio/new?onboarding=true");
  } catch (error) {
    // ... error handling
  }
}
```

#### Part B: Signin Redirect

**File**: `app/(auth)/signin/screen.tsx`

**Find the signin success handler**:

```tsx
async function handleSignin(data: SigninFormData) {
  try {
    const userCredential = await signInWithEmailAndPassword(
      auth,
      data.email,
      data.password,
    );

    // TODO: Where does user go next?
    router.push("/studio"); // Current behavior
  } catch (error) {
    // ... error handling
  }
}
```

**Updated Code**:

```tsx
async function handleSignin(data: SigninFormData) {
  try {
    const userCredential = await signInWithEmailAndPassword(
      auth,
      data.email,
      data.password,
    );

    // Fetch user's last viewed project
    const userDoc = await getDoc(doc(db, "users", userCredential.user.uid));
    const userData = userDoc.data();

    // Determine redirect destination
    if (userData?.lastViewedProject) {
      // Resume where they left off
      router.push(`/studio/${userData.lastViewedProject}`);
    } else {
      // Go to project list
      router.push("/studio");
    }
  } catch (error) {
    // ... error handling
  }
}
```

#### Part C: Track Last Viewed Project

**File**: `src/stores/workspaceStore.ts` or workspace loading logic

**Add tracking**:

```tsx
// When user opens a project
async function loadWorkspace(projectId: string) {
  const { user } = useAuthStore.getState();

  if (user) {
    // Update last viewed project
    await updateDoc(doc(db, "users", user.uid), {
      lastViewedProject: projectId,
      lastViewedAt: serverTimestamp(),
    });
  }

  // ... rest of loading logic
}
```

#### Part D: Onboarding Experience

**File**: `app/(studio)/studio/new/screen.tsx`

**Add onboarding detection**:

```tsx
"use client";
import { useSearchParams } from "next/navigation";
import { useState, useEffect } from "react";

export default function NewProjectScreen() {
  const searchParams = useSearchParams();
  const isOnboarding = searchParams.get("onboarding") === "true";
  const [showWelcome, setShowWelcome] = useState(isOnboarding);

  return (
    <>
      {/* Onboarding Welcome Modal */}
      {showWelcome && <WelcomeModal onClose={() => setShowWelcome(false)} />}

      {/* Regular new project form */}
      <NewProjectForm />
    </>
  );
}

// Create new component
function WelcomeModal({ onClose }: { onClose: () => void }) {
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Welcome to Buffalo Projects! 🦬</DialogTitle>
          <DialogDescription>
            Let's create your first project. You can develop your business idea
            over time, get feedback from mentors, and publish when ready.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="text-2xl">💡</div>
            <div>
              <h4 className="font-medium">Build in Public</h4>
              <p className="text-sm text-muted-foreground">
                Document your pivots and get real feedback from Buffalo mentors
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="text-2xl">💾</div>
            <div>
              <h4 className="font-medium">Auto-Save Everything</h4>
              <p className="text-sm text-muted-foreground">
                Your work syncs automatically. Come back anytime, from any
                device
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="text-2xl">🚀</div>
            <div>
              <h4 className="font-medium">Publish When Ready</h4>
              <p className="text-sm text-muted-foreground">
                Share your project with the Buffalo community and beyond
              </p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            onClick={onClose}
            variant="primary"
            size="lg"
            className="w-full"
          >
            Let's get started
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

**Testing**:

- [ ] Signup → Redirects to `/studio/new?onboarding=true`
- [ ] Onboarding welcome modal shows for new users
- [ ] Signin (no projects) → Redirects to `/studio`
- [ ] Signin (has last project) → Redirects to `/studio/[id]`
- [ ] Last viewed project is tracked correctly

---

## Phase 3: Polish & Wayfinding (1-2 hours)

### Fix #5: Add Breadcrumbs to Workspace

**Create Component**: `src/components/workspace/WorkspaceBreadcrumbs.tsx`

```tsx
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";

interface Breadcrumb {
  label: string;
  href?: string;
}

export function WorkspaceBreadcrumbs() {
  const pathname = usePathname();

  // Generate breadcrumbs based on current path
  const breadcrumbs = generateBreadcrumbs(pathname);

  return (
    <nav
      aria-label="Breadcrumb"
      className="flex items-center gap-2 text-sm text-muted-foreground"
    >
      {breadcrumbs.map((crumb, index) => (
        <div key={crumb.label} className="flex items-center gap-2">
          {index > 0 && <ChevronRight className="w-4 h-4" />}

          {crumb.href ? (
            <Link
              href={crumb.href}
              className="hover:text-foreground transition-colors"
            >
              {crumb.label}
            </Link>
          ) : (
            <span className="text-foreground font-medium">{crumb.label}</span>
          )}
        </div>
      ))}
    </nav>
  );
}

function generateBreadcrumbs(pathname: string): Breadcrumb[] {
  const segments = pathname.split("/").filter(Boolean);

  // Studio routes
  if (segments[0] === "studio") {
    if (segments.length === 1) {
      return [{ label: "My Studio" }];
    }

    if (segments[1] === "new") {
      return [
        { label: "My Studio", href: "/studio" },
        { label: "New Project" },
      ];
    }

    if (segments[1] && segments.length === 2) {
      return [
        { label: "My Studio", href: "/studio" },
        { label: "Edit Project" }, // Could fetch project name
      ];
    }

    if (segments[2] === "review") {
      return [
        { label: "My Studio", href: "/studio" },
        { label: "Project", href: `/studio/${segments[1]}` },
        { label: "Review Mode" },
      ];
    }
  }

  // Local routes
  if (segments[0] === "local") {
    return [{ label: "Offline Studio" }];
  }

  // Profile routes
  if (segments[0] === "profile") {
    return [{ label: "Profile" }];
  }

  // Mentor routes
  if (segments[0] === "mentor") {
    return [{ label: "Mentor Feed" }];
  }

  // Groups routes
  if (segments[0] === "groups") {
    if (segments.length === 1) {
      return [{ label: "Groups" }];
    }

    return [{ label: "Groups", href: "/groups" }, { label: "Group Detail" }];
  }

  return [];
}
```

**Usage**: Add to workspace layout

**File**: `app/(studio)/layout.tsx`

```tsx
import { WorkspaceBreadcrumbs } from "@/components/workspace/WorkspaceBreadcrumbs";

export default function StudioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen">
      {/* Navigation */}
      <PlatformNavNext />

      {/* Breadcrumbs */}
      <div className="border-b border-white/[0.08] bg-elevation-0">
        <div className="container mx-auto px-4 py-3">
          <WorkspaceBreadcrumbs />
        </div>
      </div>

      {/* Main content */}
      <main>{children}</main>
    </div>
  );
}
```

**Testing**:

- [ ] `/studio` → "My Studio"
- [ ] `/studio/new` → "My Studio > New Project"
- [ ] `/studio/[id]` → "My Studio > Edit Project"
- [ ] `/studio/[id]/review` → "My Studio > Project > Review Mode"
- [ ] Links are clickable and navigate correctly

---

## Bonus: Fix "Get Started" Header Button

**Problem**: "Get Started" button in header doesn't do anything

**File**: `src/components/navigation/PlatformNavNext.tsx`

**Current Code**:

```tsx
<Button variant="primary" size="md">
  Get Started
</Button>
```

**Updated Code**:

```tsx
"use client";
import { useAuthStore } from "@/stores/authStore";
import { useRouter } from "next/navigation";

export function PlatformNavNext() {
  const { user } = useAuthStore();
  const router = useRouter();

  const handleGetStarted = () => {
    if (user) {
      router.push("/studio/new");
    } else {
      router.push("/signup");
    }
  };

  return (
    // ... nav structure
    <Button variant="primary" size="md" onClick={handleGetStarted}>
      {user ? "New Project" : "Get Started"}
    </Button>
  );
}
```

---

## Testing Checklist

### Manual Testing:

**Unauthenticated User Flow**:

- [ ] Visit homepage
- [ ] Click "Start building" → Goes to `/signup`
- [ ] See "Try offline mode" link
- [ ] Click offline link → Goes to `/local`
- [ ] Navigation shows: Projects | Resources | About
- [ ] "Get Started" button → Goes to `/signup`

**New User Signup Flow**:

- [ ] Fill out signup form
- [ ] Submit → Redirects to `/studio/new?onboarding=true`
- [ ] Welcome modal appears
- [ ] Click "Let's get started" → Modal closes
- [ ] Create first project
- [ ] Navigation shows: Discover | My Studio | Resources | About

**Returning User Signin Flow**:

- [ ] Sign in with existing account
- [ ] If has last project → Redirects to `/studio/[id]`
- [ ] If no last project → Redirects to `/studio`
- [ ] Navigation shows authenticated state
- [ ] Click "My Studio" → Goes to project list

**Workspace Navigation**:

- [ ] Click "My Studio" in nav → Go to `/studio`
- [ ] See project list
- [ ] Click "New project" → Go to `/studio/new`
- [ ] Breadcrumbs show: "My Studio > New Project"
- [ ] Create project → Navigate to editor
- [ ] Breadcrumbs show: "My Studio > [Project Name]"

**Demo Route Protection**:

- [ ] In development: `/openai-demo` loads
- [ ] In development: `/design-system` loads
- [ ] In development: `/unified-demo` loads
- [ ] In production: All demo routes return 404

### Automated Testing:

```typescript
// tests/ia-fixes.spec.ts
import { test, expect } from "@playwright/test";

test.describe("IA Fixes", () => {
  test("Homepage CTA redirects to signup", async ({ page }) => {
    await page.goto("/");
    await page.click('text="Start building"');
    await expect(page).toHaveURL("/signup");
  });

  test("Authenticated navigation shows My Studio", async ({
    page,
    context,
  }) => {
    // Sign in first
    await signInAsTestUser(page);

    await page.goto("/");
    const myStudioLink = page.locator('nav a:has-text("My Studio")');
    await expect(myStudioLink).toBeVisible();

    await myStudioLink.click();
    await expect(page).toHaveURL("/studio");
  });

  test("Demo routes return 404 in production", async ({ page }) => {
    const response = await page.goto("/openai-demo");
    if (process.env.NODE_ENV === "production") {
      expect(response?.status()).toBe(404);
    } else {
      expect(response?.status()).toBe(200);
    }
  });

  test("Signup redirects to onboarding", async ({ page }) => {
    await page.goto("/signup");
    await fillSignupForm(page);
    await page.click('button:has-text("Create account")');

    await expect(page).toHaveURL("/studio/new?onboarding=true");
    await expect(
      page.locator('text="Welcome to Buffalo Projects"'),
    ).toBeVisible();
  });
});
```

---

## Rollout Strategy

### Step 1: Deploy to Staging

1. Merge PR with all fixes
2. Deploy to staging environment
3. Run full manual test suite
4. Verify no regressions

### Step 2: Gradual Production Rollout

1. Deploy Phase 1 fixes first (critical)
2. Monitor analytics for 24 hours
3. Check for errors in Sentry
4. Deploy Phase 2 (post-auth experience)
5. Monitor for 24 hours
6. Deploy Phase 3 (polish)

### Step 3: Monitor & Iterate

- Track signup conversion rates
- Monitor "/studio" page views
- Check bounce rates on demo routes
- Collect user feedback
- Iterate based on data

---

## Success Criteria

**Quantitative Metrics**:

- [ ] ↑ 30%+ signup conversions from homepage
- [ ] ↑ 50%+ navigation to `/studio` after signin
- [ ] ↓ 100% traffic to demo routes in production
- [ ] ↓ 50% bounce rate on auth pages

**Qualitative Metrics**:

- [ ] User feedback: "I know where to find my projects"
- [ ] User feedback: "Onboarding was clear"
- [ ] Support requests about navigation ↓ 80%
- [ ] Time to first project creation ↓ 30%

---

## Estimated Timeline

```
Day 1 Morning (2h):
├── Fix #1: Homepage CTAs
├── Fix #2: Navigation update
└── Fix #3: Hide demo routes

Day 1 Afternoon (2h):
├── Fix #4: Post-auth redirects
└── Onboarding modal

Day 2 Morning (1h):
├── Fix #5: Breadcrumbs
└── Polish & testing

Day 2 Afternoon (1h):
├── Write tests
├── Deploy to staging
└── QA pass

Total: 6 hours over 2 days
```

---

## Files to Modify Summary

```
✏️  To Modify:
├── app/page.tsx                              (Homepage CTAs)
├── src/components/navigation/PlatformNavNext.tsx (Navigation)
├── app/openai-demo/page.tsx                  (Hide demo)
├── app/design-system/page.tsx                (Hide demo)
├── app/unified-demo/page.tsx                 (Hide demo)
├── app/(auth)/signup/screen.tsx              (Post-auth redirect)
├── app/(auth)/signin/screen.tsx              (Post-auth redirect)
├── src/stores/workspaceStore.ts              (Track last viewed)
├── app/(studio)/studio/new/screen.tsx        (Onboarding)
└── app/(studio)/layout.tsx                   (Breadcrumbs)

📝 To Create:
├── src/components/workspace/WorkspaceBreadcrumbs.tsx
├── src/components/workspace/WelcomeModal.tsx (if separate)
└── tests/ia-fixes.spec.ts

📖 To Update:
├── .env.example                              (Add demo page flag)
└── docs/DEPLOYMENT.md                        (Document env vars)
```

---

_Ready to implement!_ 🚀
